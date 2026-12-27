import { emailTemplatePresets } from "./emailTemplatePresets.js";

const assetBase =
  "https://surelysend.com/email-template-assets/v2/";

const assetNames = [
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

const approvedImages = new Set(
  assetNames.map(name => assetBase + name + ".jpg")
);

export function isMasterSampleImage(value: string) {
  return approvedImages.has(value);
}

type Style = {
  hero: string;
  secondary?: string;
  accent: string;
  background: string;
  ink: string;
  heading: string;
  description: string;
  caption?: string;
  note?: string;
  arrangement: "hero" | "editorial" | "promotion" | "feature" | "grid";
};

const styles: Record<string, Style> = {
  "new-arrivals": {
    hero: "hero-arrivals",
    secondary: "sage-saree",
    accent: "#365B4B",
    background: "#F4F2E9",
    ink: "#283B31",
    heading: "A fresh perspective",
    description: "Discover new silhouettes, thoughtful details and beautiful everyday style.",
    caption: "The new season edit",
    note: "Find inspiration for the moments that matter.",
    arrangement: "hero",
  },
  "premium-collection": {
    hero: "hero-premium",
    secondary: "emerald-embroidery",
    accent: "#214838",
    background: "#F4EFE5",
    ink: "#243A30",
    heading: "Elegance, reimagined",
    description: "Discover considered design and timeless sophistication.",
    caption: "Beauty in the details",
    note: "An invitation to explore our premium collection.",
    arrangement: "editorial",
  },
  "sale-offers": {
    hero: "plum-saree",
    secondary: "accessories",
    accent: "#832A46",
    background: "#F9E8E7",
    ink: "#592235",
    heading: "Beautiful finds. Better prices.",
    description: "Explore our selected offers and find something you love.",
    caption: "Make it yours",
    note: "Discover more styles in our collection.",
    arrangement: "promotion",
  },
  "flash-sale": {
    hero: "coral-textile",
    accent: "#BA301D",
    background: "#FFF1E7",
    ink: "#76251B",
    heading: "FLASH SALE",
    description: "Your next favourite style is waiting. Explore our latest offers.",
    arrangement: "promotion",
  },
  "festive-collection": {
    hero: "hero-festive",
    secondary: "festive-silk",
    accent: "#78243C",
    background: "#F7E9D7",
    ink: "#572632",
    heading: "Made for celebration",
    description: "Rich colours, intricate details and beautiful festive inspiration.",
    caption: "Celebrate beautifully",
    note: "Discover styles for your special occasions.",
    arrangement: "hero",
  },
  "welcome-email": {
    hero: "hero-lifestyle",
    secondary: "linen-style",
    accent: "#886447",
    background: "#F8F3EB",
    ink: "#42372E",
    heading: "Welcome to our world",
    description: "We are delighted you are here. Discover a collection inspired by everyday elegance.",
    caption: "Find your inspiration",
    note: "Explore our collections at your own pace.",
    arrangement: "editorial",
  },
  "brand-introduction": {
    hero: "linen-rail",
    secondary: "hero-lifestyle",
    accent: "#6B6250",
    background: "#F4F1E9",
    ink: "#3E392F",
    heading: "Style with a story",
    description: "Get to know our brand, our inspiration and the collections we bring together.",
    caption: "Discover our perspective",
    note: "Explore the details behind our collection.",
    arrangement: "editorial",
  },
  "product-launch": {
    hero: "sage-saree",
    secondary: "coral-textile",
    accent: "#526B49",
    background: "#EDF1E6",
    ink: "#354732",
    heading: "Something new has arrived",
    description: "A fresh addition to discover, with beautiful details and distinctive style.",
    caption: "Take a closer look",
    note: "Discover the inspiration behind our newest selection.",
    arrangement: "hero",
  },
  "single-product": {
    hero: "plum-saree",
    accent: "#69425E",
    background: "#F5EDF2",
    ink: "#493046",
    heading: "In the spotlight",
    description: "Discover our featured design and take a closer look at its individual details.",
    arrangement: "feature",
  },
  "featured-product": {
    hero: "accessories",
    accent: "#8F6745",
    background: "#F6EEE4",
    ink: "#48382B",
    heading: "A considered favourite",
    description: "A featured selection to inspire your personal style.",
    arrangement: "feature",
  },
  "customer-appreciation": {
    hero: "linen-style",
    accent: "#9B5F5B",
    background: "#FAEFEC",
    ink: "#60403D",
    heading: "A heartfelt thank you",
    description: "Thank you for being part of our journey. Your support means so much to us.",
    arrangement: "editorial",
  },
  "exclusive-invitation": {
    hero: "hero-premium",
    secondary: "festive-silk",
    accent: "#80633B",
    background: "#F4EBDD",
    ink: "#4E3E2C",
    heading: "An invitation to discover",
    description: "Join us for a closer look at our specially selected collection.",
    caption: "Explore something special",
    note: "Find inspiration in our latest edit.",
    arrangement: "editorial",
  },
  "seasonal-campaign": {
    hero: "seasonal-linen",
    secondary: "hero-lifestyle",
    accent: "#A4613F",
    background: "#F7EDE1",
    ink: "#65402E",
    heading: "A season of new beginnings",
    description: "Refresh your style with beautiful colours and new inspiration.",
    caption: "The seasonal edit",
    note: "Discover ideas for your everyday wardrobe.",
    arrangement: "hero",
  },
  "newsletter": {
    hero: "linen-rail",
    secondary: "coral-textile",
    accent: "#736A57",
    background: "#F6F4ED",
    ink: "#443F34",
    heading: "The style journal",
    description: "Your regular roundup of collection news, inspiration and beautiful discoveries.",
    caption: "From our latest edit",
    note: "Explore our news and discover more inspiration.",
    arrangement: "editorial",
  },
  "product-catalogue": {
    hero: "hero-arrivals",
    accent: "#365B4B",
    background: "#F2F3EB",
    ink: "#344438",
    heading: "Discover the collection",
    description: "Explore our latest selection and find your personal favourites.",
    arrangement: "grid",
  },
  "latest-arrivals": {
    hero: "sage-saree",
    accent: "#526B49",
    background: "#F0F3E8",
    ink: "#354732",
    heading: "Fresh from the collection",
    description: "Discover the newest additions to our collection.",
    arrangement: "grid",
  },
  "bestselling-products": {
    hero: "hero-premium",
    accent: "#795A36",
    background: "#F7EFE2",
    ink: "#54412D",
    heading: "Customer favourites",
    description: "Explore our selection of popular styles.",
    arrangement: "grid",
  },
  "discounted-products": {
    hero: "plum-saree",
    accent: "#A33545",
    background: "#F9E8E8",
    ink: "#692B37",
    heading: "Style worth discovering",
    description: "Browse selected products and discover our latest offers.",
    arrangement: "grid",
  },
  "weekly-picks": {
    hero: "hero-lifestyle",
    accent: "#70604A",
    background: "#F5F1E7",
    ink: "#453C30",
    heading: "The weekly edit",
    description: "A curated selection of styles to inspire your week.",
    arrangement: "grid",
  },
  "clearance-collection": {
    hero: "seasonal-linen",
    accent: "#A34426",
    background: "#FFF0E1",
    ink: "#71351F",
    heading: "The clearance edit",
    description: "Explore selected styles and discover our clearance offers.",
    arrangement: "grid",
  },
};

export const emailTemplatePresetsV2 = emailTemplatePresets.map(original => {
  const style = styles[original.key];

  if (!style) {
    throw new Error("Missing professional design: " + original.key);
  }

  let sequence = 0;

  type Block = Record<string, unknown>;

  const blocks: Block[] = [];

  function add(
    type: string,
    content = "",
    extra: Block = {}
  ) {
    blocks.push({
      id: original.key + "-v2-" + (++sequence),
      type,
      content,
      image: "",
      link: "",
      price: "",
      color: style.accent,
      ...extra,
    });
  }

  function image(name: string, alt: string) {
    const url = assetBase + name + ".jpg";

    if (!isMasterSampleImage(url)) {
      throw new Error("Invalid sample image: " + name);
    }

    add("image", alt, {
      image: url,
      appearance: {
        backgroundColor: style.background,
        paddingX: 0,
        paddingY: 0,
        alignment: "center",
      },
    });
  }

  function headline() {
    add("heading", style.heading, {
      appearance: {
        backgroundColor: style.background,
        textColor: style.ink,
        fontFamily: "Georgia",
        fontSize: 32,
        fontWeight: "normal",
        paddingX: 24,
        paddingY: 20,
        alignment: "center",
      },
    });

    add("text", style.description, {
      appearance: {
        backgroundColor: style.background,
        textColor: style.ink,
        fontFamily: "Arial",
        fontSize: 16,
        paddingX: 24,
        paddingY: 12,
        alignment: "center",
      },
    });
  }

  function featureCard(name: string, position: "left" | "right") {
    add("advanced_card", style.caption || "Discover the details", {
      image: assetBase + name + ".jpg",
      advancedCard: {
        imagePosition: position,
        imageWidth: 50,
        alignment: "left",
        verticalAlignment: "middle",
        description: style.note || style.description,
        buttonText: "Discover More",
        backgroundColor: style.background,
        textColor: style.ink,
        headingColor: style.ink,
        buttonColor: style.accent,
        buttonTextColor: "#FFFFFF",
        borderColor: style.background,
        borderWidth: 0,
        borderRadius: 0,
        padding: 16,
        gap: 16,
        headingSize: 24,
        textSize: 15,
        fontFamily: "Georgia",
        headingBold: false,
        showPrice: false,
        showButton: false,
      },
    });
  }

  add("heading", "{{brand_name}}", {
    appearance: {
      backgroundColor: "#FFFFFF",
      textColor: style.accent,
      fontFamily: "Georgia",
      fontSize: 25,
      fontWeight: "bold",
      letterSpacing: 2,
      alignment: "center",
      paddingX: 16,
      paddingY: 22,
    },
  });

  if (
    style.arrangement === "promotion" ||
    style.arrangement === "feature"
  ) {
    headline();
    image(style.hero, original.name + " sample photograph");
  } else {
    image(style.hero, original.name + " sample photograph");
    headline();
  }

  if (original.templateType === "dynamic") {
    const dynamic = original.designBlocks.find(
      block => block.type === "dynamic_collection"
    );

    if (!dynamic) {
      throw new Error("Missing dynamic collection: " + original.key);
    }

    blocks.push({
      ...dynamic,
      id: original.key + "-v2-" + (++sequence),
      color: style.accent,
      appearance: {
        backgroundColor: "#FFFFFF",
        textColor: style.ink,
        fontFamily: "Arial",
        fontSize: 15,
        paddingX: 8,
        paddingY: 12,
        alignment: "center",
      },
    });
  }

  if (style.secondary) {
    featureCard(
      style.secondary,
      style.arrangement === "editorial" ? "right" : "left"
    );
  }

  const previousButton = original.designBlocks.find(
    block => block.type === "button"
  );

  add("button", previousButton?.content || "Explore Collection", {
    appearance: {
      backgroundColor: style.background,
      textColor: "#FFFFFF",
      fontFamily: "Arial",
      fontSize: 15,
      fontWeight: "bold",
      alignment: "center",
      paddingX: 24,
      paddingY: 24,
      cornerRadius: 0,
    },
  });

  add("divider", "", {
    appearance: {
      backgroundColor: "#FFFFFF",
      paddingX: 24,
      paddingY: 12,
    },
  });

  add("text", "Thank you for being part of our community.", {
    appearance: {
      backgroundColor: "#FFFFFF",
      textColor: style.ink,
      fontFamily: "Arial",
      fontSize: 13,
      alignment: "center",
      paddingX: 24,
      paddingY: 16,
    },
  });

  return {
    ...original,
    accentColor: style.accent,
    designBlocks: blocks,
  };
});
