const https = require("node:https");
const dns = require("node:dns").promises;
const sharp = require("sharp");

const {
  validateImageUrl,
  isPublicIp,
} = require("./validateImageUrl");

const MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 5 * 1024 * 1024;
const MAX_PIXELS = 25_000_000;

async function downloadImage(imageUrl) {
  const validated = await validateImageUrl(imageUrl);
  const url = new URL(validated);

  const addresses = await dns.lookup(url.hostname, {
    all: true,
  });

  if (!addresses.length) {
    throw new Error("Image hostname could not be resolved");
  }

  if (addresses.some(({ address }) => !isPublicIp(address))) {
    throw new Error(
      "Image hostname resolves to a non-public address"
    );
  }

  const selected = addresses[0];

  const originalBuffer = await new Promise((resolve, reject) => {
    const request = https.get(
      url,
      {
        timeout: 15000,
        lookup: (_hostname, options, callback) => {
          if (options.all) {
            callback(null, [{
              address: selected.address,
              family: selected.family,
            }]);
          } else {
            callback(
              null,
              selected.address,
              selected.family
            );
          }
        },
        headers: {
          Accept: "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif",
          "User-Agent": "SurelySend/1.0",
        },
      },
      (response) => {
        if (response.statusCode !== 200) {
          response.resume();
          reject(
            new Error(
              "Image URL returned HTTP " + response.statusCode
            )
          );
          return;
        }

        const contentType = String(
          response.headers["content-type"] || ""
        ).split(";")[0].trim().toLowerCase();

        const allowedTypes = [
          "image/jpeg",
          "image/png",
          "image/webp",
          "image/avif",
          "image/heic",
          "image/heif",
          "application/octet-stream",
        ];

        if (!allowedTypes.includes(contentType)) {
          response.resume();
          reject(
            new Error("Unsupported image content type")
          );
          return;
        }

        const declaredLength = Number(
          response.headers["content-length"]
        );

        if (
          Number.isFinite(declaredLength) &&
          declaredLength > MAX_DOWNLOAD_BYTES
        ) {
          response.resume();
          reject(new Error("Image exceeds 5 MB"));
          return;
        }

        const chunks = [];
        let size = 0;

        response.on("data", (chunk) => {
          size += chunk.length;

          if (size > MAX_DOWNLOAD_BYTES) {
            response.destroy(
              new Error("Image exceeds 5 MB")
            );
            return;
          }

          chunks.push(chunk);
        });

        response.on("end", () => {
          const buffer = Buffer.concat(chunks);

          if (!buffer.length) {
            reject(new Error("Image is empty"));
            return;
          }

          resolve(buffer);
        });

        response.on("error", reject);
        response.on("aborted", () => {
          reject(new Error("Image download interrupted"));
        });
      }
    );

    request.on("timeout", () => {
      request.destroy(
        new Error("Image download timed out")
      );
    });

    request.on("error", reject);
  });

  try {
    const image = sharp(originalBuffer, {
      failOn: "error",
      limitInputPixels: MAX_PIXELS,
      animated: false,
    });

    const metadata = await image.metadata();

    const allowedFormats = [
      "jpeg",
      "png",
      "webp",
      "avif",
      "heif",
      "tiff",
      "gif",
    ];

    if (!allowedFormats.includes(metadata.format)) {
      throw new Error("Unsupported image format");
    }

    const convertedBuffer = await image
      .rotate()
      .flatten({ background: "#ffffff" })
      .jpeg({
        quality: 85,
        mozjpeg: true,
      })
      .toBuffer();

    if (convertedBuffer.length > MAX_OUTPUT_BYTES) {
      throw new Error(
        "Converted image exceeds 5 MB"
      );
    }

    if (
      convertedBuffer.length < 3 ||
      !convertedBuffer.subarray(0, 3).equals(
        Buffer.from([255, 216, 255])
      )
    ) {
      throw new Error(
        "JPEG conversion verification failed"
      );
    }

    return convertedBuffer;
  } catch (error) {
    throw new Error(
      "Image processing failed: " +
      (error instanceof Error
        ? error.message
        : "Unknown error")
    );
  }
}

module.exports = { downloadImage };
