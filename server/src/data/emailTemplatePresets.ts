type TemplateType = "custom" | "dynamic";

type BlockType =
  | "heading"
  | "text"
  | "image"
  | "button"
  | "divider"
  | "product"
  | "advanced_card"
  | "dynamic_collection";

interface PresetInput {
  key: string;
  name: string;
  category: string;
  subject: string;
  heading: string;
  description: string;
  button: string;
  color: string;
  layout: string;
  templateType: TemplateType;
  productCount?: number;
  columns?: 1 | 2 | 3;
}

const presets: PresetInput[] = [
  {
    key: "new-arrivals",
    name: "New Arrivals",
    category: "Products",
    subject: "Discover What's New",
    heading: "Fresh Styles. New Possibilities.",
    description: "Explore our latest collection and discover something you will love.",
    button: "Explore New Arrivals",
    color: "#234E46",
    layout: "hero",
    templateType: "custom",
  },
  {
    key: "premium-collection",
    name: "Premium Collection",
    category: "Products",
    subject: "Discover Timeless Elegance",
    heading: "An Expression of Elegance",
    description: "Thoughtfully selected designs for those who appreciate the finer details.",
    button: "Explore Collection",
    color: "#947344",
    layout: "editorial",
    templateType: "custom",
  },
  {
    key: "sale-offers",
    name: "Sale & Offers",
    category: "Promotions",
    subject: "Beautiful Finds, Better Prices",
    heading: "Discover Our Special Offers",
    description: "Find something you love at a price you will appreciate.",
    button: "Shop Offers",
    color: "#B42318",
    layout: "promotion",
    templateType: "custom",
  },
  {
    key: "flash-sale",
    name: "Flash Sale",
    category: "Promotions",
    subject: "Explore Our Flash Sale",
    heading: "FLASH SALE",
    description: "Discover selected products and special prices.",
    button: "Shop the Sale",
    color: "#DC2626",
    layout: "promotion",
    templateType: "custom",
  },
  {
    key: "festive-collection",
    name: "Festive Collection",
    category: "Seasonal",
    subject: "Celebrate Every Occasion in Style",
    heading: "Celebrate Beautiful Moments",
    description: "Discover a collection inspired by celebrations and special occasions.",
    button: "Explore Festive Collection",
    color: "#8B2450",
    layout: "hero",
    templateType: "custom",
  },
  {
    key: "welcome-email",
    name: "Welcome Email",
    category: "Brand",
    subject: "Welcome to Our World",
    heading: "We're Glad You're Here",
    description: "Thank you for joining us. Discover our collections and get to know our brand.",
    button: "Discover More",
    color: "#008B69",
    layout: "minimal",
    templateType: "custom",
  },
  {
    key: "brand-introduction",
    name: "Brand Introduction",
    category: "Brand",
    subject: "Get to Know Our Brand",
    heading: "Our Story Begins Here",
    description: "Discover our inspiration, our collections and what makes our brand special.",
    button: "About Us",
    color: "#334155",
    layout: "editorial",
    templateType: "custom",
  },
  {
    key: "product-launch",
    name: "Product Launch",
    category: "Products",
    subject: "Introducing Something New",
    heading: "Meet Our Latest Creation",
    description: "Discover the details behind our newest addition.",
    button: "Discover Now",
    color: "#4338CA",
    layout: "hero",
    templateType: "custom",
  },
  {
    key: "single-product",
    name: "Single Product Showcase",
    category: "Products",
    subject: "Something Special for You",
    heading: "In the Spotlight",
    description: "Take a closer look at our featured product.",
    button: "View Product",
    color: "#0F766E",
    layout: "product",
    templateType: "custom",
  },
  {
    key: "featured-product",
    name: "Featured Product",
    category: "Products",
    subject: "Discover Our Featured Pick",
    heading: "Our Featured Pick",
    description: "A thoughtfully selected product worth exploring.",
    button: "Explore Product",
    color: "#92400E",
    layout: "product",
    templateType: "custom",
  },
  {
    key: "customer-appreciation",
    name: "Customer Appreciation",
    category: "Brand",
    subject: "A Special Thank You",
    heading: "Thank You for Being With Us",
    description: "We appreciate your support and look forward to sharing more with you.",
    button: "Stay Connected",
    color: "#BE185D",
    layout: "minimal",
    templateType: "custom",
  },
  {
    key: "exclusive-invitation",
    name: "Exclusive Invitation",
    category: "Brand",
    subject: "You're Invited",
    heading: "An Invitation Just for You",
    description: "Join us and discover something special.",
    button: "Discover More",
    color: "#785C35",
    layout: "editorial",
    templateType: "custom",
  },
  {
    key: "seasonal-campaign",
    name: "Seasonal Campaign",
    category: "Seasonal",
    subject: "A New Season of Inspiration",
    heading: "Refresh Your Style",
    description: "Discover fresh ideas and beautiful selections for the season.",
    button: "Shop the Season",
    color: "#0369A1",
    layout: "hero",
    templateType: "custom",
  },
  {
    key: "newsletter",
    name: "Newsletter",
    category: "Brand",
    subject: "News, Inspiration and More",
    heading: "What's Happening",
    description: "Stay connected with our latest news, collections and inspiration.",
    button: "Read More",
    color: "#475569",
    layout: "newsletter",
    templateType: "custom",
  },
  {
    key: "product-catalogue",
    name: "Product Catalogue",
    category: "Products",
    subject: "Discover Our Collection",
    heading: "Explore Our Products",
    description: "Find your next favourite from our collection.",
    button: "Explore More",
    color: "#008B69",
    layout: "grid",
    templateType: "dynamic",
    productCount: 6,
    columns: 3,
  },
  {
    key: "latest-arrivals",
    name: "Latest Arrivals",
    category: "Products",
    subject: "Fresh Finds You'll Love",
    heading: "Just Arrived",
    description: "Discover the latest additions to our collection.",
    button: "Shop New Arrivals",
    color: "#166534",
    layout: "grid",
    templateType: "dynamic",
    productCount: 6,
    columns: 2,
  },
  {
    key: "bestselling-products",
    name: "Bestselling Products",
    category: "Products",
    subject: "Discover Our Bestsellers",
    heading: "Customer Favourites",
    description: "Explore some of our most popular products.",
    button: "Shop Bestsellers",
    color: "#92400E",
    layout: "grid",
    templateType: "dynamic",
    productCount: 4,
    columns: 2,
  },
  {
    key: "discounted-products",
    name: "Discounted Products",
    category: "Promotions",
    subject: "Discover Great Value",
    heading: "Special Prices",
    description: "Explore selected products with attractive prices.",
    button: "Shop Offers",
    color: "#B91C1C",
    layout: "grid",
    templateType: "dynamic",
    productCount: 6,
    columns: 3,
  },
  {
    key: "weekly-picks",
    name: "Weekly Product Picks",
    category: "Products",
    subject: "Your Weekly Dose of Inspiration",
    heading: "This Week's Picks",
    description: "Discover our curated selection for this week.",
    button: "Explore Picks",
    color: "#6D28D9",
    layout: "grid",
    templateType: "dynamic",
    productCount: 4,
    columns: 2,
  },
  {
    key: "clearance-collection",
    name: "Clearance Collection",
    category: "Promotions",
    subject: "Explore Our Clearance Collection",
    heading: "Clearance Collection",
    description: "Discover selected products at special prices.",
    button: "Shop Clearance",
    color: "#C2410C",
    layout: "grid",
    templateType: "dynamic",
    productCount: 6,
    columns: 3,
  },
];

export function createEmailPreset(preset: PresetInput) {
  let sequence = 0;

  function block(
    type: BlockType,
    content = "",
    extra: Record<string, unknown> = {}
  ) {
    return {
      id: `${preset.key}-${++sequence}`,
      type,
      content,
      image: "",
      link: "",
      price: "",
      color: preset.color,
      ...extra,
    };
  }

  const blocks = [
    block("heading", "{{brand_name}}"),
    block("divider"),
    block("heading", preset.heading),
  ];

  if (preset.layout === "hero") {
    blocks.push(block("image", "Collection image"));
  }

  if (
    preset.layout === "editorial" ||
    preset.layout === "product"
  ) {
    blocks.push(block("advanced_card", preset.heading, {
      advancedCard: {
        imagePosition: "left",
        imageWidth: 50,
        alignment: "left",
        verticalAlignment: "middle",
        description: preset.description,
        buttonText: preset.button,
        backgroundColor: "#FAFAF9",
        textColor: "#444444",
        headingColor: preset.color,
        buttonColor: preset.color,
        buttonTextColor: "#FFFFFF",
        borderColor: "#E5E7EB",
        borderWidth: 0,
        borderRadius: 8,
        padding: 20,
        gap: 16,
        headingSize: 26,
        textSize: 15,
        fontFamily: "Georgia",
        headingBold: true,
        showPrice: false,
        showButton: true,
      },
    }));
  } else {
    blocks.push(block("text", preset.description));
  }

  if (preset.templateType === "dynamic") {
    blocks.push(block("dynamic_collection", "", {
      dynamicCollection: {
        collectionId: "",
        productCount: preset.productCount || 6,
        columns: preset.columns || 3,
        showPrice: true,
        showMrp: true,
        showDiscount: true,
        showButton: true,
      },
    }));
  }

  if (preset.layout === "newsletter") {
    blocks.push(
      block("divider"),
      block("heading", "Latest Updates"),
      block("text", "Add your latest news and announcements here.")
    );
  }

  if (preset.layout === "promotion") {
    blocks.push(
      block("image", "Promotional banner"),
      block("heading", "Explore Our Offers")
    );
  }

  blocks.push(
    block("button", preset.button),
    block("divider"),
    block("text", "Thank you for being part of our community.")
  );

  return {
    key: preset.key,
    name: preset.name,
    category: preset.category,
    subject: preset.subject,
    description: preset.description,
    templateType: preset.templateType,
    layout: preset.layout,
    accentColor: preset.color,
    designBlocks: blocks,
    isActive: true,
  };
}

export const emailTemplatePresets =
  presets.map(createEmailPreset);
