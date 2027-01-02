import type { ClientSession } from "mongoose";
import { MarketingProductCollection } from "../models/MarketingProductCollection.js";
import { MarketingProduct } from "../models/MarketingProduct.js";
import {
  getCollectionProducts,
} from "./marketingProductCollectionService.js";
import {
  validateEmailCatalogProducts,
} from "./emailCatalogValidationService.js";
import {
  buildMarketingHtml,
  buildMarketingText,
  type EmailDesignBlock,
} from "./emailMarketingRenderer.js";

function clean(value: unknown, limit: number) {
  return String(value || "")
    .replace(/[{}]/g, "")
    .trim()
    .slice(0, limit);
}

function safeUrl(value: unknown) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" &&
      !url.username && !url.password
      ? url.href : "";
  } catch {
    return "";
  }
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}


export async function validateDynamicCollections(
  organizationId: string,
  blocks: unknown[]
) {
  const ids = new Set<string>();
  let expandedCount = 0;

  for (const block of blocks as EmailDesignBlock[]) {
    if (block.type !== "dynamic_collection") {
      if (block.dynamicCollection) {
        throw new Error("Invalid dynamic collection block.");
      }
      expandedCount++;
      continue;
    }

    const config = block.dynamicCollection;

    if (
      !config ||
      !/^[a-fA-F0-9]{24}$/.test(config.collectionId) ||
      !Number.isInteger(config.productCount) ||
      config.productCount < 1 ||
      config.productCount > 24 ||
      ![1, 2, 3].includes(config.columns)
    ) {
      throw new Error("Invalid dynamic collection configuration.");
    }

    if (
      block.catalogProductId ||
      block.catalogCollectionId ||
      block.catalogSnapshot
    ) {
      throw new Error(
        "Dynamic collections cannot contain fixed product references."
      );
    }

    expandedCount += config.productCount;
    ids.add(config.collectionId.toLowerCase());
  }

  if (expandedCount > 50) {
    throw new Error(
      "The expanded email cannot contain more than 50 blocks."
    );
  }

  if (!ids.size) return;

  const count = await MarketingProductCollection.countDocuments({
    organization: organizationId,
    _id: { $in: [...ids] },
    status: "active",
  });

  if (count !== ids.size) {
    throw new Error(
      "One or more dynamic collections are unavailable."
    );
  }
}

async function expandDynamicCollections(
  organizationId: string,
  blocks: EmailDesignBlock[],
  purpose: "design" | "live",
  session: ClientSession
): Promise<EmailDesignBlock[]> {
  const expanded: EmailDesignBlock[] = [];

  for (const block of blocks) {
    if (block.type !== "dynamic_collection") {
      expanded.push(block);
      continue;
    }

    const config = block.dynamicCollection;

    if (
      !config ||
      !Number.isInteger(config.productCount) ||
      config.productCount < 1 ||
      config.productCount > 24 ||
      ![1, 2, 3].includes(config.columns)
    ) {
      throw new Error("Invalid dynamic collection configuration.");
    }

    const collection =
      await MarketingProductCollection.findOne({
        _id: config.collectionId,
        organization: organizationId,
        status: "active",
      }).session(session).lean();

    if (!collection) {
      throw new Error("Dynamic product collection is unavailable.");
    }

    const result = await getCollectionProducts(
      organizationId,
      config.collectionId,
      {
        purpose: purpose === "live" ? "marketing" : "preview",
        page: 1,
        limit: config.productCount,
        session,
      }
    );

    if (!result.items.length) {
      throw new Error(
        "No suitable products found in collection: " +
        collection.name
      );
    }

    for (const product of result.items) {
      const currency = product.currency || "INR";

      if (
        !Number.isFinite(product.sellingPrice) ||
        product.sellingPrice < 0
      ) {
        throw new Error("Invalid catalog product price.");
      }

      const discounted =
        typeof product.mrp === "number" &&
        product.mrp > product.sellingPrice;

      const discount = discounted
        ? Math.round(
            (1 - product.sellingPrice / product.mrp) * 100
          )
        : 0;

      const productId = String(product._id);

      expanded.push({
        id: block.id + "-" + productId,
        type: "product",
        content: clean(product.title, 900) +
          (config.showDiscount && discount > 0
            ? " · " + discount + "% OFF"
            : ""),
        image: safeUrl(product.primaryImage),
        link: safeUrl(product.productUrl),
        price: config.showPrice
          ? money(product.sellingPrice, currency)
          : "",
        mrp: config.showPrice &&
          config.showMrp && discounted
          ? money(product.mrp, currency)
          : "",
        columns: config.columns,
        color: block.color,
        hideProductButton: !config.showButton || !safeUrl(product.productUrl),
        appearance: block.appearance,
        catalogProductId: productId,
        catalogCollectionId: config.collectionId,
        catalogDisplay: {
          showPrice: config.showPrice,
          showMrp: config.showMrp,
          showDiscount: config.showDiscount,
        },
        catalogSnapshot: {
          sellingPrice: product.sellingPrice,
          mrp: product.mrp ?? null,
          currency,
        },
      });
    }
  }

  if (expanded.length > 50) {
    throw new Error(
      "Expanded email exceeds the 50-block limit."
    );
  }

  return expanded;
}

export async function renderCatalogEmail(
  organizationId: string,
  template: {
    subject: string;
    html: string;
    text?: string;
    designBlocks?: unknown[];
  },
  purpose: "design" | "live",
  session: ClientSession
) {
  const blocks = await expandDynamicCollections(
    organizationId,
    (template.designBlocks || []) as EmailDesignBlock[],
    purpose,
    session
  );

  const linked = blocks.filter(block =>
    block.catalogProductId !== undefined ||
    block.catalogCollectionId !== undefined ||
    block.catalogSnapshot !== undefined
  );

  if (!linked.length) {
    return {
      subject: template.subject,
      html: template.html,
      text: template.text || "",
    };
  }

  await validateEmailCatalogProducts(
    organizationId,
    blocks,
    purpose,
    session,
    true
  );

  const ids = [...new Set(
    linked.map(block => block.catalogProductId!)
  )];

  const products = await MarketingProduct.find({
    organization: organizationId,
    _id: { $in: ids },
  }).session(session).lean();

  const productMap = new Map<string, any>(
    products.map(product =>
      [String(product._id), product] as const
    )
  );

  // Confirm membership in the current collection.
  const collectionIds = [...new Set(
    linked.map(block => block.catalogCollectionId!)
  )];

  const memberships = new Map<string, Set<string>>();

  for (const collectionId of collectionIds) {
    const members = new Set<string>();

    for (let page = 1; page <= 50; page++) {
      const result = await getCollectionProducts(
        organizationId,
        collectionId,
        {
          purpose: purpose === "live" ? "marketing" : "preview",
          page,
          limit: 100,
          session,
        }
      );

      for (const item of result.items) {
        members.add(String(item._id));
      }

      if (page >= result.totalPages) break;
    }

    memberships.set(collectionId, members);
  }

  const refreshed = blocks.map(block => {
    if (!block.catalogProductId) return block;

    const product = productMap.get(block.catalogProductId);

    if (
      !product ||
      !memberships.get(block.catalogCollectionId!)
        ?.has(block.catalogProductId)
    ) {
      throw new Error(
        "Product is no longer available in its collection: " +
        block.content
      );
    }

    const currency = product.currency || "INR";

    const display = block.catalogDisplay || {
      showPrice: Boolean(block.price),
      showMrp: Boolean(block.mrp),
      showDiscount: /\s*·\s*\d+%\s*OFF\s*$/i.test(block.content),
    };

    const showPrice =
      display.showPrice &&
      block.advancedCard?.showPrice !== false;

    const discounted =
      typeof product.mrp === "number" &&
      product.mrp > product.sellingPrice;

    const discount = discounted
      ? Math.round(
          (1 - product.sellingPrice / product.mrp) * 100
        )
      : 0;

    const title = clean(product.title, 900);

    return {
      ...block,
      hideProductButton: block.hideProductButton || !safeUrl(product.productUrl),
      content: title +
        (display.showDiscount && discount > 0
          ? " · " + discount + "% OFF"
          : ""),
      image: safeUrl(product.primaryImage),
      link: safeUrl(product.productUrl),
      price: showPrice
        ? money(product.sellingPrice, currency)
        : "",
      mrp: showPrice && display.showMrp && discounted
        ? money(product.mrp, currency)
        : "",
      catalogSnapshot: {
        sellingPrice: product.sellingPrice,
        mrp: product.mrp ?? null,
        currency,
      },
    };
  });

  const html = buildMarketingHtml(refreshed);
  const text = buildMarketingText(refreshed);

  if (html.length > 250000 || text.length > 50000) {
    throw new Error("Generated email exceeds the permitted size.");
  }

  return {
    subject: template.subject,
    html,
    text,
  };
}
