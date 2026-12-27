import type { EmailDesignBlock } from "@/lib/email-campaign-api";
import { buildMarketingHtml } from "./email-template-builder";

const assetBase =
  "https://surelysend.com/email-template-assets/v2/";

const sampleProducts = [
  { image: "sage-saree", name: "Sample: Sage Collection" },
  { image: "plum-saree", name: "Sample: Plum Collection" },
  { image: "emerald-embroidery", name: "Sample: Emerald Edit" },
  { image: "accessories", name: "Sample: Accessories" },
  { image: "linen-style", name: "Sample: Everyday Style" },
  { image: "coral-textile", name: "Sample: Coral Collection" },
];

const sampleNames = [
  "hero-arrivals",
  "hero-premium",
  "hero-lifestyle",
  "hero-festive",
  "sage-saree",
  "linen-rail",
  "festive-silk",
  "plum-saree",
  "accessories",
  "linen-style",
  "coral-textile",
  "emerald-embroidery",
  "seasonal-linen",
];

export const MASTER_SAMPLE_IMAGES = sampleNames.map(
  name => assetBase + name + ".jpg"
);

export function isMasterSampleImage(value: string) {
  return MASTER_SAMPLE_IMAGES.includes(value);
}

export function previewImageUrl(value: string) {
  return isMasterSampleImage(value)
    ? value.replace(
        assetBase,
        "/email-template-assets/v2/"
      )
    : value;
}

const previewLink = "https://preview.example.invalid/";

export type PreviewProduct = {
  _id: string;
  title: string;
  primaryImage?: string;
  productUrl?: string;
  sellingPrice: number;
  mrp?: number | null;
  currency?: string;
  discountPercentage?: number;
};

export type CollectionPreviews = Record<
  string, PreviewProduct[] | null
>;

function formatPrice(
  value: number | null | undefined,
  currency = "INR"
) {
  if (typeof value !== "number" ||
      !Number.isFinite(value) || value < 0) {
    return "";
  }

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return String(value);
  }
}

export function buildLibraryPreview(
  blocks: EmailDesignBlock[],
  brandName = "YOUR BRAND",
  collections?: CollectionPreviews
) {
  const expanded: EmailDesignBlock[] = [];

  for (const original of blocks) {
    const block = {
      ...original,
      content: original.content.replace(
        /\{\{brand_name\}\}/g,
        () => brandName || "YOUR BRAND"
      ),
    };

    if (block.type === "dynamic_collection") {
      const config = block.dynamicCollection;

      const count = Math.max(
        1,
        Math.min(config?.productCount || 6, 24)
      );

      if (collections && config?.collectionId) {
        const products = collections[block.id];

        if (!products?.length) {
          expanded.push({
            id: block.id + "-collection-status",
            type: "text",
            content:
              products === undefined
                ? "Loading collection preview..."
                : products === null
                  ? "Unable to load collection preview."
                  : "No products found in this collection.",
            image: "",
            link: "",
            price: "",
            color: block.color,
          });

          continue;
        }

        for (const product of products.slice(0, count)) {
          const showPrice = config.showPrice !== false;

          expanded.push({
            id: block.id + "-catalog-" + product._id,
            type: "product",
            content: product.title,
            image: product.primaryImage || "",
            link: config.showButton === false
              ? "" : product.productUrl || "",
            price: showPrice
              ? formatPrice(product.sellingPrice, product.currency)
              : "",
            mrp: showPrice &&
              config.showMrp !== false &&
              typeof product.mrp === "number" &&
              product.mrp > product.sellingPrice
                ? formatPrice(product.mrp, product.currency)
                : "",
            color: block.color,
            columns: config.columns || 3,
            hideProductButton: config.showButton === false ||
              !product.productUrl,
            appearance: block.appearance,
          });
        }

        continue;
      }

      expanded.push({
        id: block.id + "-preview-label",
        type: "text",
        content: "Sample product preview",
        image: "",
        link: "",
        price: "",
        color: block.color,
        appearance: {
          textColor: "#777777",
          backgroundColor: "#FFFFFF",
          fontFamily: "Arial",
          fontSize: 12,
          paddingY: 8,
          alignment: "center",
        },
      });

      for (let index = 0; index < count; index++) {
        const product =
          sampleProducts[index % sampleProducts.length];

        expanded.push({
          id: block.id + "-preview-" + index,
          type: "product",
          content: product.name,
          image: assetBase + product.image + ".jpg",
          link: config?.showButton === false
            ? "" : previewLink,
          price: config?.showPrice === false
            ? "" : "₹ —",
          mrp: "",
          color: block.color,
          columns: config?.columns || 3,
          hideProductButton: config?.showButton === false,
          appearance: block.appearance,
        });
      }

      continue;
    }

    if (
      block.type === "image" ||
      block.type === "product" ||
      block.type === "advanced_card"
    ) {
      if (!collections && !block.image && !block.catalogProductId) {
        block.image = assetBase + "hero-lifestyle.jpg";
      }
    }

    if (
      !block.link &&
      (
        block.type === "button" ||
        (
          block.type === "product" &&
          !block.hideProductButton
        ) ||
        (
          block.type === "advanced_card" &&
          block.advancedCard?.showButton
        )
      )
    ) {
      block.link = previewLink;
    }

    expanded.push(block);
  }

  // Preview-only changes must never be stored or sent.
  let html = buildMarketingHtml(expanded);

  for (const url of MASTER_SAMPLE_IMAGES) {
    html = html.replaceAll(
      'src="' + url + '"',
      'src="' + previewImageUrl(url) + '"'
    );
  }

  // Prevent navigation from gallery and editor previews.
  html = html.replace(/\s+href="[^"]*"/gi, "");

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <style>
    html,body { margin:0; padding:0; background:#f4f5f6; }
    img { max-width:100%; }
    a { pointer-events:none; cursor:default; }
  </style>
</head>
<body>${html}</body>
</html>`;
}
