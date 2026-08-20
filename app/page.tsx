"use client";

import Image from "next/image";
import LuxuryIntro from "./LuxuryIntro";
import ScentFinder from "./ScentFinder";
import UiIcon from "./UiIcon";
import { money, products, type Category, type Product } from "@/lib/catalog";
import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Filter = "All" | Category | "Best Sellers";
type LinkIconName = "instagram" | "facebook" | "mail" | "phone" | "location" | "whatsapp" | "search" | "bag" | "grid" | "eye" | "pen" | "send";
type PolicyKey = "terms" | "privacy" | "shipping" | "returns";

const DELIVERY_FEE = 149;

type CartItem = {
  product: string;
  size: 40 | 50;
  quantity: number;
};

type PolicyDocument = {
  title: string;
  summary: string;
  sections: Array<{
    heading: string;
    paragraphs?: string[];
    bullets?: string[];
  }>;
};

type CustomerReview = {
  id: number | string;
  product: string;
  rating: number;
  name: string;
  city: string;
  content: string;
  images?: string[];
  verified?: boolean;
  createdAt?: string;
};

type InventoryPublic = { product: string; sizeMl: 40 | 50; tracked: boolean; stock: number | null; lowStockThreshold: number };

type ReviewSummary = {
  count: number;
  average: number;
  verified: number;
  breakdown: Record<string, number>;
};

const emptyReviewSummary: ReviewSummary = { count: 0, average: 0, verified: 0, breakdown: { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 } };

async function compressReviewImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose image files only.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Each photo must be smaller than 8 MB.");
  const source = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new window.Image();
      element.onload = () => resolve(element);
      element.onerror = reject;
      element.src = source;
    });
    const maxDimension = 960;
    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.68);
  } finally {
    URL.revokeObjectURL(source);
  }
}

const customerNotes: CustomerReview[] = [];


const policies: Record<PolicyKey, PolicyDocument> = {
  terms: {
    title: "Terms & Conditions",
    summary: "These terms explain how you may use the Seraan Collection website and how fragrance orders are handled.",
    sections: [
      {
        heading: "Agreement and eligibility",
        paragraphs: ["By using this website or placing an order with Seraan Collection, you agree to these terms. You must be at least 18 years old, or place the order with the involvement of a parent or legal guardian."],
      },
      {
        heading: "Products, prices and availability",
        bullets: [
          "Prices are shown in Pakistani Rupees and may change before an order is confirmed.",
          "Product images are prepared carefully, but packaging colour and appearance may vary slightly because of lighting, screens or later packaging updates.",
          "Fragrance preference and perceived longevity are personal and can differ by skin, environment and use.",
          "All products and sizes remain subject to availability. We may correct an obvious listing or pricing error before accepting an order.",
        ],
      },
      {
        heading: "Orders and payment",
        paragraphs: ["Submitting checkout creates and saves your order immediately. Seraan Collection may still contact you if stock or delivery details require clarification, and an order may be cancelled before dispatch if an item is unavailable. Please provide complete and accurate contact and delivery information."],
        bullets: [
          "An order may be declined or cancelled before dispatch if stock is unavailable, details cannot be verified, or misuse or fraud is reasonably suspected.",
          "You may request cancellation before dispatch. Once dispatched, the Refund & Return Policy applies.",
          "Cash on Delivery is currently available through website checkout. Standard nationwide delivery is Rs. 149 per order.",
        ],
      },
      {
        heading: "Safe product use",
        paragraphs: ["Perfume is for external use only. Avoid contact with eyes, broken skin, heat and open flames. Keep products away from children. Stop use if irritation occurs and seek appropriate medical advice when needed."],
      },
      {
        heading: "Website content and acceptable use",
        paragraphs: ["The Seraan name, logo, product presentation, photographs, copy and website design belong to Seraan Collection or are used with permission. They may not be copied, resold, altered or used commercially without written permission. You must not misuse the website, attempt unauthorised access, or interfere with its operation."],
      },
      {
        heading: "Responsibility and applicable law",
        paragraphs: ["We aim to keep the website accurate and available, but cannot promise uninterrupted or error-free access. To the extent permitted by law, Seraan Collection is not responsible for indirect or consequential loss arising from website use. Nothing in these terms limits a customer right that cannot legally be excluded."],
        bullets: ["These terms are governed by the laws of Pakistan and the applicable laws of Punjab. Please contact us first so we can try to resolve any concern fairly and promptly."],
      },
      {
        heading: "Changes and contact",
        paragraphs: ["We may update these terms when our products, ordering process or legal obligations change. The date shown on this policy identifies the latest version. Questions may be sent to seraancollections@gmail.com or 0322 9553835."],
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    summary: "This policy explains what customer information Seraan Collection receives and how it is used and protected.",
    sections: [
      {
        heading: "Information we receive",
        bullets: [
          "Contact and order information such as your name, phone number, email address, delivery address, selected products and order history.",
          "Review information you choose to publish, including your first name, city, selected fragrance, rating, written feedback and any review photos you upload. If you choose purchase verification, your order number and checkout phone are used only to check the order record; the phone is not published with the review.",
          "Messages and support details you send through WhatsApp, email, Instagram or Facebook.",
          "Basic technical information made available by the website or hosting service, such as browser type, device information, IP address and pages visited.",
        ],
      },
      {
        heading: "How we use information",
        bullets: [
          "To confirm, prepare, deliver and support your order.",
          "To respond to questions, returns, complaints and other customer-service requests.",
          "To protect the website, prevent misuse and improve products and the customer experience.",
          "To meet record-keeping, tax, legal or regulatory requirements where applicable.",
          "To send promotional messages only where you have asked for or agreed to them; you may opt out at any time.",
        ],
      },
      {
        heading: "Sharing your information",
        paragraphs: ["We do not sell customer information. We may share only the information reasonably needed with delivery companies, payment providers, website and communications providers, professional advisers, or public authorities when required by law. These providers handle information under their own obligations and service terms."],
      },
      {
        heading: "Storage, security and retention",
        paragraphs: ["We use reasonable organisational and technical safeguards and limit access to people who need the information for store operations. No internet or storage system is completely secure. We keep information only for as long as reasonably needed for orders, support, accounting, fraud prevention and legal requirements, then delete or anonymise it where practical."],
      },
      {
        heading: "Your choices",
        paragraphs: ["You may ask to access, correct or delete personal information held directly by Seraan Collection by contacting us. Some order records may need to be retained for legitimate business or legal reasons. Third-party services such as WhatsApp, Instagram and Facebook have their own privacy practices."],
      },
      {
        heading: "Cookies, children and updates",
        paragraphs: ["The website may use essential technical storage needed for security, performance or device-level preferences. It is not directed to children, and we do not knowingly request personal information from children without a parent or guardian. We may update this policy when our practices change."],
      },
      {
        heading: "Contact",
        paragraphs: ["For a privacy question or request, email seraancollections@gmail.com or call 0322 9553835."],
      },
    ],
  },
  shipping: {
    title: "Shipping Policy",
    summary: "This policy describes how confirmed Seraan Collection orders are prepared and delivered.",
    sections: [
      {
        heading: "Delivery coverage and charges",
        paragraphs: ["We deliver within Pakistan to locations served by our courier partners. Standard nationwide delivery is charged at Rs. 149 per order. Special delivery requests, re-delivery or courier exceptions may have a separate charge when applicable."],
      },
      {
        heading: "Processing and estimated delivery",
        bullets: [
          "Confirmed orders are normally prepared within 1–2 business days, excluding public holidays.",
          "Estimated delivery is usually 2–4 working days after dispatch. Remote areas may take longer.",
          "Delivery dates are estimates rather than guarantees and may be affected by weather, holidays, courier disruption, security conditions or other events outside our control.",
        ],
      },
      {
        heading: "Confirmation and tracking",
        paragraphs: ["Please check the recipient name, phone number, city and full address before confirming your order. When tracking is available, it will be shared through WhatsApp or another contact method provided with the order."],
      },
      {
        heading: "Delivery attempts and address issues",
        paragraphs: ["The customer is responsible for providing an accurate, accessible address and responding to courier calls. Re-delivery or address-correction charges caused by incomplete information, an unavailable recipient or a refused parcel may be charged to the customer."],
      },
      {
        heading: "Damaged, missing or incorrect parcels",
        paragraphs: ["Inspect the parcel as soon as it arrives. If a product is missing, incorrect, leaking or visibly damaged, contact us within 48 hours of delivery and keep the product, packaging and courier label. Clear photographs or a short video may be requested so we can assess and resolve the issue."],
      },
      {
        heading: "Shipping support",
        paragraphs: ["For delivery help, contact Seraan Collection on WhatsApp or call 0322 9553835, or email seraancollections@gmail.com."],
      },
    ],
  },
  returns: {
    title: "Refund & Return Policy",
    summary: "We want every Seraan order to arrive correctly and in excellent condition. The rules below explain when a return, exchange or refund may be available.",
    sections: [
      {
        heading: "Return window and eligibility",
        paragraphs: ["You may request a return within 7 days of delivery. To be eligible, the fragrance must be unused, unopened, sealed and in its original undamaged packaging, with proof of purchase."],
      },
      {
        heading: "Items that cannot be returned",
        bullets: [
          "Opened, sprayed, tested, used or altered fragrances.",
          "Items without their original seal, packaging or proof of purchase.",
          "A return based only on fragrance preference, perceived longevity or a change of mind after the seal has been opened.",
          "Promotional, clearance or specially arranged items unless they arrive defective, damaged or incorrect.",
        ],
      },
      {
        heading: "Damaged, leaking or incorrect products",
        paragraphs: ["Contact us within 48 hours of delivery if an item arrives damaged, leaking, defective or different from the confirmed order. Keep all packaging and provide clear photos or video. If the claim is accepted, we will arrange an appropriate replacement, exchange or refund."],
      },
      {
        heading: "How to request a return",
        bullets: [
          "Message 0322 9553835 or email seraancollections@gmail.com with your name, order details, reason and supporting images where relevant.",
          "Wait for approval and return instructions before sending anything. Unauthorised or cash-on-delivery returns may be refused.",
          "Pack the item securely. The customer normally pays return delivery for an approved change-of-mind return; Seraan Collection will cover reasonable return delivery when we sent an incorrect or verified defective item.",
        ],
      },
      {
        heading: "Inspection, exchanges and refunds",
        paragraphs: ["Returned items are inspected after arrival. If approved, an exchange or refund will normally be processed within 7–10 business days using the original or another agreed payment method. Financial providers may require additional time to post the amount. Original delivery charges are not refundable unless the return resulted from our error or a verified defect."],
      },
      {
        heading: "Fair treatment",
        paragraphs: ["We may refuse a return that does not meet this policy, but nothing here removes a customer right that applies under law. Contact us if you believe an exceptional circumstance should be reviewed."],
      },
    ],
  },
};

function LinkIcon({ name }: { name: LinkIconName }) {
  const common = {
    className: "link-icon",
    viewBox: "0 0 24 24",
    "aria-hidden": true,
    focusable: false,
  } as const;

  if (name === "search") {
    return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.5 15.5 4.2 4.2" /></svg>;
  }

  if (name === "bag") {
    return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6.2 8.3h11.6l1 12H5.2l1-12Z" /><path d="M9 8.3V6.5a3 3 0 0 1 6 0v1.8" /></svg>;
  }

  if (name === "grid") {
    return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1" /><rect x="14" y="3.5" width="6.5" height="6.5" rx="1" /><rect x="3.5" y="14" width="6.5" height="6.5" rx="1" /><rect x="14" y="14" width="6.5" height="6.5" rx="1" /></svg>;
  }

  if (name === "eye") {
    return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.8" /></svg>;
  }

  if (name === "pen") {
    return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4l11-11-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4M4 20l4-4" /></svg>;
  }

  if (name === "send") {
    return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m21 3-7.4 18-3.1-7.5L3 10.4 21 3Z" /><path d="m10.5 13.5 5-5" /></svg>;
  }

  if (name === "facebook") {
    return <svg {...common} fill="currentColor"><path d="M13.55 21v-8.12h2.73l.41-3.17h-3.14V7.68c0-.92.26-1.55 1.58-1.55h1.68V3.3c-.29-.04-1.29-.12-2.45-.12-2.42 0-4.08 1.48-4.08 4.2v2.33H7.55v3.17h2.73V21h3.27Z" /></svg>;
  }

  if (name === "instagram") {
    return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.4" cy="6.7" r="1" fill="currentColor" stroke="none" /></svg>;
  }

  if (name === "mail") {
    return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>;
  }

  if (name === "phone") {
    return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 3.5 11 7.8 8.9 9.9a15 15 0 0 0 5.2 5.2l2.1-2.1 4.3 2.5-.8 3.3a2.7 2.7 0 0 1-2.7 2.1C9.3 20.2 3.8 14.7 3.1 7a2.7 2.7 0 0 1 2.1-2.7l3.3-.8Z" /></svg>;
  }

  if (name === "location") {
    return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
  }

  return <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.45L3 20.5l1.55-4.7A8.5 8.5 0 1 1 20.5 11.5Z" /><path d="M8.4 7.8c.5 3.8 2.4 5.7 6.2 6.3l1.2-1.5 2.2 1.1c-.2 1.5-1.1 2.3-2.7 2.3-4.4-.4-7.2-3.2-7.6-7.6 0-1.5.8-2.4 2.3-2.6l1.1 2.2-1.5 1.2" /></svg>;
}

export default function Home() {
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [active, setActive] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState<40 | 50>(50);
  const [quantity, setQuantity] = useState(1);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewProduct, setReviewProduct] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewName, setReviewName] = useState("");
  const [reviewCity, setReviewCity] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [reviewOrderNumber, setReviewOrderNumber] = useState("");
  const [reviewOrderPhone, setReviewOrderPhone] = useState("");
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary>(emptyReviewSummary);
  const [liveReviews, setLiveReviews] = useState<CustomerReview[]>([]);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [reviewProductFilter, setReviewProductFilter] = useState("All");
  const [reviewRatingFilter, setReviewRatingFilter] = useState(0);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(true);
  const [reviewLoadError, setReviewLoadError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewSuccess, setReviewSuccess] = useState("");
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [inventory, setInventory] = useState<InventoryPublic[]>([]);
  const heroVisualRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const policyCloseButtonRef = useRef<HTMLButtonElement>(null);
  const reviewCloseButtonRef = useRef<HTMLButtonElement>(null);
  const reviewsTrackRef = useRef<HTMLDivElement>(null);
  const cartCloseButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const policyCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reviewCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesFilter = filter === "All" ? true : filter === "Best Sellers" ? product.bestSeller : product.category === filter;
      const matchesSearch = !normalizedQuery || product.name.toLowerCase().includes(normalizedQuery) || product.category.toLowerCase().includes(normalizedQuery);
      return matchesFilter && matchesSearch;
    });
  }, [filter, query]);

  const displayedProducts = showAllProducts ? visibleProducts : visibleProducts.slice(0, 4);
  const displayedReviews = liveReviews.length ? liveReviews : customerNotes;
  const filteredReviews = displayedReviews.filter((review) => (reviewProductFilter === "All" || review.product === reviewProductFilter) && (!reviewRatingFilter || review.rating === reviewRatingFilter));
  const visibleReviews = showAllReviews ? filteredReviews : filteredReviews.slice(0, 10);
  const ratingLabel = reviewSummary.count ? reviewSummary.average.toFixed(2) : "NEW";
  const selectedUnitPrice = active ? (selectedSize === 40 ? active.price40 : active.price50) : 0;
  const selectedInventory = active ? inventory.find((row) => row.product === active.name && row.sizeMl === selectedSize) : undefined;
  const selectedOutOfStock = Boolean(selectedInventory?.tracked && Number(selectedInventory.stock || 0) <= 0);
  const cartDetails = useMemo(() => cart.flatMap((item) => {
    const product = products.find((candidate) => candidate.name === item.product);
    if (!product) return [];
    const price = item.size === 40 ? product.price40 : product.price50;
    return [{ ...item, productData: product, price, lineTotal: price * item.quantity }];
  }), [cart]);
  const cartCount = cartDetails.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cartDetails.reduce((sum, item) => sum + item.lineTotal, 0);
  const cartDeliveryFee = cartDetails.length ? DELIVERY_FEE : 0;
  const cartTotal = cartSubtotal + cartDeliveryFee;

  const saveCart = (nextCart: CartItem[]) => {
    setCart(nextCart);
    try { localStorage.setItem("seraan_cart", JSON.stringify(nextCart)); } catch { /* local storage may be unavailable */ }
  };

  const addToCart = (product: Product, size: 40 | 50, itemQuantity: number, openBag = true) => {
    const next = [...cart];
    const existingIndex = next.findIndex((item) => item.product === product.name && item.size === size);
    if (existingIndex >= 0) {
      next[existingIndex] = { ...next[existingIndex], quantity: Math.min(10, next[existingIndex].quantity + itemQuantity) };
    } else {
      next.push({ product: product.name, size, quantity: Math.min(10, itemQuantity) });
    }
    saveCart(next);
    setModalOpen(false);
    setTimeout(() => setActive(null), 280);
    if (openBag) setCartOpen(true);
  };

  const buyNow = (product: Product, size: 40 | 50, itemQuantity: number) => {
    const next = [...cart];
    const existingIndex = next.findIndex((item) => item.product === product.name && item.size === size);
    if (existingIndex >= 0) next[existingIndex] = { ...next[existingIndex], quantity: Math.min(10, next[existingIndex].quantity + itemQuantity) };
    else next.push({ product: product.name, size, quantity: Math.min(10, itemQuantity) });
    try { localStorage.setItem("seraan_cart", JSON.stringify(next)); } catch { /* continue to checkout */ }
    window.location.assign("/checkout");
  };

  const updateCartQuantity = (productName: string, size: 40 | 50, nextQuantity: number) => {
    saveCart(cart.map((item) => item.product === productName && item.size === size ? { ...item, quantity: Math.max(1, Math.min(10, nextQuantity)) } : item));
  };

  const removeCartItem = (productName: string, size: 40 | 50) => {
    saveCart(cart.filter((item) => !(item.product === productName && item.size === size)));
  };

  const whatsappLink = (product?: Product, size: 40 | 50 = 50, itemQuantity = 1) => {
    const message = product
      ? `Assalam-o-Alaikum, I want to order ${itemQuantity} × Seraan ${product.name} ${size}ml. Total: ${money((size === 40 ? product.price40 : product.price50) * itemQuantity)}.`
      : "Assalam-o-Alaikum, I would like to place an order from Seraan Collection.";
    return `https://wa.me/923229553835?text=${encodeURIComponent(message)}`;
  };

  const closeModal = useCallback(() => {
    if (!active) return;
    setModalOpen(false);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setActive(null);
      previousFocusRef.current?.focus();
    }, 300);
  }, [active]);

  const openModal = (product: Product) => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelectedSize(50);
    setQuantity(1);
    setActive(product);
    setModalOpen(true);
  };

  const closePolicy = useCallback(() => {
    if (!activePolicy) return;
    setPolicyOpen(false);
    if (policyCloseTimerRef.current) clearTimeout(policyCloseTimerRef.current);
    policyCloseTimerRef.current = setTimeout(() => {
      setActivePolicy(null);
      previousFocusRef.current?.focus();
    }, 300);
  }, [activePolicy]);

  const openPolicy = (policy: PolicyKey) => {
    if (policyCloseTimerRef.current) clearTimeout(policyCloseTimerRef.current);
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setActivePolicy(policy);
    setPolicyOpen(true);
  };

  const closeReview = useCallback(() => {
    if (!reviewOpen) return;
    setReviewModalOpen(false);
    if (reviewCloseTimerRef.current) clearTimeout(reviewCloseTimerRef.current);
    reviewCloseTimerRef.current = setTimeout(() => {
      setReviewOpen(false);
      previousFocusRef.current?.focus();
    }, 300);
  }, [reviewOpen]);

  const openReview = () => {
    if (reviewCloseTimerRef.current) clearTimeout(reviewCloseTimerRef.current);
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setReviewProduct("");
    setReviewRating(5);
    setReviewName("");
    setReviewCity("");
    setReviewText("");
    setReviewImages([]);
    setReviewOrderNumber("");
    setReviewOrderPhone("");
    setReviewError("");
    setReviewOpen(true);
    setReviewModalOpen(true);
  };

  const submitReview = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setReviewSubmitting(true);
    setReviewError("");

    try {
      const formData = new FormData(event.currentTarget);
      if (formData.get("website")) return;

      const cleanName = reviewName.replace(/\s+/g, " ").trim();
      const cleanCity = reviewCity.replace(/\s+/g, " ").trim();
      const cleanContent = reviewText.replace(/\s+/g, " ").trim();

      if (!products.some((product) => product.name === reviewProduct)) throw new Error("Please select a valid fragrance.");
      if (cleanName.length < 2 || cleanName.length > 40) throw new Error("Please enter a name between 2 and 40 characters.");
      if (cleanCity.length > 50) throw new Error("City must be 50 characters or fewer.");
      if (cleanContent.length < 20 || cleanContent.length > 500) throw new Error("Your review must be between 20 and 500 characters.");
      if (/(https?:\/\/|www\.)/i.test(cleanContent)) throw new Error("Links are not allowed in reviews.");

      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product: reviewProduct,
          rating: reviewRating,
          name: cleanName,
          city: cleanCity,
          content: cleanContent,
          images: reviewImages,
          orderNumber: reviewOrderNumber,
          orderPhone: reviewOrderPhone,
          website: formData.get("website"),
        }),
      });
      const responseText = await response.text();
      let result: { review?: CustomerReview; summary?: ReviewSummary; error?: string } = {};
      if (responseText.trim()) {
        try {
          result = JSON.parse(responseText) as typeof result;
        } catch {
          throw new Error("The review service returned an invalid response. Please try again later.");
        }
      }
      if (!response.ok || !result.review) {
        throw new Error(result.error || "Your review could not be published.");
      }

      const review = result.review;
      setLiveReviews((current) => [review, ...current.filter((item) => item.id !== review.id)].slice(0, 100));
      if (result.summary) setReviewSummary(result.summary);
      setReviewSuccess(`Thank you, ${review.name}. Your review is now live${review.verified ? " as a verified purchase" : ""}.`);
      closeReview();
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : "Your review could not be published.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const chooseFilter = (nextFilter: Filter) => {
    setFilter(nextFilter);
    setQuery("");
    setShowAllProducts(false);
    document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" });
  };

  const trapModalFocus = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab") return;
    const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])"));
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  useEffect(() => {
    document.body.classList.toggle("modal-open", Boolean(active || activePolicy || reviewOpen || cartOpen));
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeModal();
        closePolicy();
        closeReview();
        setCartOpen(false);
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.classList.remove("modal-open");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [active, activePolicy, cartOpen, closeModal, closePolicy, closeReview, reviewOpen]);

  useEffect(() => {
    if (modalOpen) closeButtonRef.current?.focus();
  }, [modalOpen]);

  useEffect(() => {
    if (policyOpen) policyCloseButtonRef.current?.focus();
  }, [policyOpen]);

  useEffect(() => {
    if (reviewModalOpen) reviewCloseButtonRef.current?.focus();
  }, [reviewModalOpen]);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (cartOpen) cartCloseButtonRef.current?.focus();
  }, [cartOpen]);

  useEffect(() => {
    const controller = new AbortController();

    const loadReviews = async () => {
      setReviewLoading(true);
      setReviewLoadError("");
      try {
        const response = await fetch("/api/reviews", {
          cache: "no-store",
          signal: controller.signal,
        });
        const responseText = await response.text();
        let result: { reviews?: CustomerReview[]; summary?: ReviewSummary; error?: string } = {};
        if (responseText.trim()) {
          try {
            result = JSON.parse(responseText) as typeof result;
          } catch {
            throw new Error("Invalid review service response.");
          }
        }
        if (!response.ok || !Array.isArray(result.reviews)) {
          throw new Error(result.error || "Unable to load customer reviews.");
        }
        setLiveReviews(result.reviews.slice(0, 100));
        if (result.summary) setReviewSummary(result.summary);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          // Featured customer notes remain visible even when a fresh deployment
          // has not yet been connected to the shared reviews database.
          setLiveReviews([]);
          setReviewLoadError("");
        }
      } finally {
        if (!controller.signal.aborted) setReviewLoading(false);
      }
    };

    void loadReviews();
    const timer = window.setInterval(() => { if (!document.hidden) void loadReviews(); }, 30000);
    return () => { window.clearInterval(timer); controller.abort(); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/inventory", { cache: "no-store" }).then((response) => response.json()).then((result: { inventory?: InventoryPublic[] }) => { if (!cancelled && Array.isArray(result.inventory)) setInventory(result.inventory); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (policyCloseTimerRef.current) clearTimeout(policyCloseTimerRef.current);
    if (reviewCloseTimerRef.current) clearTimeout(reviewCloseTimerRef.current);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("seraan_cart");
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) {
          setCart(parsed.filter((item) => products.some((product) => product.name === item.product) && (item.size === 40 || item.size === 50) && Number.isInteger(item.quantity) && item.quantity > 0).map((item) => ({ ...item, quantity: Math.min(10, item.quantity) })));
        }
      }
    } catch { /* start with an empty cart */ }
    setCartHydrated(true);
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try { localStorage.setItem("seraan_cart", JSON.stringify(cart)); } catch { /* local storage may be unavailable */ }
  }, [cart, cartHydrated]);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const update = () => {
      setHeaderScrolled(window.scrollY > 18);
      if (!reducedMotion && heroVisualRef.current) {
        heroVisualRef.current.style.setProperty("--hero-shift", `${Math.min(window.scrollY * 0.045, 26)}px`);
      }
      frame = 0;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-visible)");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }),
      { threshold: 0.12, rootMargin: "0px 0px -40px" },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [filter, query, displayedProducts.length, liveReviews.length, showAllReviews]);

  return (
    <main id="top">
      <LuxuryIntro />
      <div className="ambient-grain" aria-hidden="true" />
      <div className="announcement">NATIONWIDE STANDARD DELIVERY · RS. 149</div>

      <header className={headerScrolled ? "site-header scrolled" : "site-header"}>
        <a className="wordmark" href="#top" aria-label="Seraan Collection home"><span>SERAAN</span><small>COLLECTION</small></a>
        <button className="menu-button" type="button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} onClick={() => { setMenuOpen((current) => !current); setSearchOpen(false); }}><span /><span /></button>
        <nav className={menuOpen ? "main-nav open" : "main-nav"} aria-label="Main navigation">
          <a href="#top" onClick={() => setMenuOpen(false)}>HOME</a>
          <a href="#collection" onClick={() => setMenuOpen(false)}>THE COLLECTION</a>
          <a href="#scent-finder" onClick={() => setMenuOpen(false)}>SCENT FINDER</a>
          <a href="#signature" onClick={() => setMenuOpen(false)}>THE SIGNATURE</a>
          <a href="#story" onClick={() => setMenuOpen(false)}>OUR STORY</a>
          <a href="#promise" onClick={() => setMenuOpen(false)}>THE PROMISE</a>
        </nav>
        <div className="header-actions">
          <button className="text-action" type="button" aria-expanded={searchOpen} onClick={() => { setSearchOpen((current) => !current); setMenuOpen(false); }}><LinkIcon name="search" /> SEARCH</button>
          <button className="order-link cart-trigger" type="button" onClick={() => { setCartOpen(true); setSearchOpen(false); setMenuOpen(false); }} aria-label={`Open shopping bag with ${cartCount} item${cartCount === 1 ? "" : "s"}`}><LinkIcon name="bag" /> BAG <span className="cart-count" aria-hidden="true">{cartCount}</span></button>
        </div>
      </header>

      <div className={searchOpen ? "search-panel open" : "search-panel"} aria-hidden={!searchOpen}>
        <label htmlFor="site-search">Find your fragrance</label>
        <div className="search-field"><input ref={searchInputRef} id="site-search" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setFilter("All"); setShowAllProducts(false); }} placeholder="Search Atish, Bloom, Victor…" tabIndex={searchOpen ? 0 : -1} /></div>
        <a href="#collection" tabIndex={searchOpen ? 0 : -1} onClick={() => setSearchOpen(false)}>VIEW RESULTS</a>
      </div>

      <section className="editorial-hero" aria-labelledby="hero-title">
        <div className="hero-ghost" aria-hidden="true">SERAAN</div>
        <div className="hero-copy">
          <p className="kicker hero-enter">THE SIGNATURE COLLECTION · 2026</p>
          <h1 className="hero-enter" id="hero-title">Victor</h1>
          <p className="hero-tagline hero-enter">Power, captured<br />in a bottle.</p>
          <div className="hero-price hero-enter"><strong>{money(products[10].price40)}</strong><span>40 ML · EAU DE PARFUM</span></div>
          <div className="hero-actions hero-enter"><button type="button" onClick={() => openModal(products[10])}>DISCOVER VICTOR</button><a href="#collection">EXPLORE ALL</a></div>
        </div>
        <div className="hero-visual" ref={heroVisualRef}>
          <Image
            src="/products/victor.webp"
            alt="Seraan Victor Eau de Parfum"
            fill
            priority
            unoptimized
            sizes="(max-width: 820px) 100vw, 62vw"
            style={{ objectFit: "contain", objectPosition: "center" }}
          />
        </div>
        <div className="hero-edition"><span>01</span><p>POWER &amp; CONFIDENCE<br />A SERAAN SIGNATURE</p></div>
      </section>

      <section className="fragrance-intro" id="signature">
        <div className="intro-visual reveal" data-reveal><Image src="/products/bloom.webp" alt="Seraan Bloom surrounded by soft flowers" fill unoptimized sizes="(max-width: 760px) 100vw, 50vw" /></div>
        <div className="intro-copy reveal" data-reveal>
          <p className="kicker">THE FRAGRANCE</p>
          <h2>Bold. Feminine.<br /><em>Fearless.</em></h2>
          <p>A graceful expression of confidence, Bloom brings a soft floral presence to moments that deserve to be remembered.</p>
          <button type="button" className="line-button" onClick={() => openModal(products[5])}>DISCOVER BLOOM</button>
        </div>
      </section>

      <section className="collection-section" id="collection">
        <div className="collection-ghost" aria-hidden="true">COLLECTION</div>
        <div className="section-heading reveal" data-reveal><p className="kicker">THE SERAAN EDIT</p><h2>Find your signature</h2><span>Twelve distinctive fragrances. One unforgettable collection.</span></div>
        <div className="filter-row reveal" data-reveal aria-label="Filter products">
          {(["All", "Men", "Women", "Unisex", "Best Sellers"] as Filter[]).map((item) => (
            <button type="button" key={item} className={filter === item ? "active" : ""} aria-pressed={filter === item} onClick={() => { setFilter(item); setShowAllProducts(false); }}>{item}</button>
          ))}
        </div>
        <p className="sr-only" role="status">{displayedProducts.length} of {visibleProducts.length} fragrance{visibleProducts.length === 1 ? "" : "s"} shown.</p>
        <div className="product-grid" id="product-grid" key={`${filter}-${query}-${showAllProducts ? "all" : "preview"}`}>
          {displayedProducts.map((product, index) => (
            <article className="product-card reveal" data-reveal style={{ "--delay": `${Math.min(index * 45, 225)}ms` } as CSSProperties} key={product.name}>
              <button type="button" className="product-visual" onClick={() => openModal(product)} aria-label={`View ${product.name} details`}>
                <Image src={product.image} alt={`Seraan ${product.name} perfume bottle`} fill unoptimized sizes="(max-width: 620px) 100vw, (max-width: 860px) 50vw, (max-width: 1120px) 33vw, 25vw" />
                <span className="product-index">{String(index + 1).padStart(2, "0")}</span>
                <span className="product-category">{product.category}</span>
                <span className="quick-view">VIEW THE FRAGRANCE</span>
              </button>
              <div className="product-copy"><div><h3>{product.name}</h3><p>EAU DE PARFUM · {product.category.toUpperCase()}</p></div><span>FROM {money(product.price40)}</span></div>
              <a className="product-profile-link" href={`/perfumes/${product.slug}`}>FULL SCENT PROFILE <UiIcon name="bottle" /></a>
            </article>
          ))}
        </div>
        {!showAllProducts && visibleProducts.length > 4 && <div className="show-all-row"><button type="button" className="line-button show-all-button" aria-controls="product-grid" onClick={() => setShowAllProducts(true)}><LinkIcon name="grid" /> SHOW ALL PRODUCTS</button></div>}
        {visibleProducts.length === 0 && <p className="empty-state" role="status">No fragrance matches your search.</p>}
        {(filter !== "All" || query) && <button type="button" className="line-button reset-button" onClick={() => { setFilter("All"); setQuery(""); setShowAllProducts(false); }}>VIEW THE COMPLETE COLLECTION</button>}
      </section>

      <ScentFinder onSelect={openModal} />

      <section className="scent-marquee" aria-hidden="true"><div><span>FIND YOUR SIGNATURE</span><i>✦</i><span>WEAR THE MEMORY</span><i>✦</i><span>LEAVE A TRAIL</span><i>✦</i><span>FIND YOUR SIGNATURE</span><i>✦</i></div></section>

      <section className="composition-section" aria-labelledby="composition-title">
        <div className="composition-title reveal" data-reveal><p className="kicker">THREE LAYERS. ONE SIGNATURE.</p><h2 id="composition-title">The art of<br />presence</h2></div>
        <div className="composition-visual reveal" data-reveal><Image src="/products/victor.webp" alt="Seraan Victor signature fragrance" fill unoptimized sizes="(max-width: 760px) 100vw, 38vw" /></div>
        <div className="composition-notes">
          <article className="reveal" data-reveal style={{ "--delay": "40ms" } as CSSProperties}><strong>01</strong><div><h3>First Impression</h3><p>A confident opening that commands attention.</p></div></article>
          <article className="reveal" data-reveal style={{ "--delay": "100ms" } as CSSProperties}><strong>02</strong><div><h3>The Character</h3><p>Refined depth, balanced with quiet elegance.</p></div></article>
          <article className="reveal" data-reveal style={{ "--delay": "160ms" } as CSSProperties}><strong>03</strong><div><h3>The Trail</h3><p>A memorable finish designed to linger.</p></div></article>
        </div>
      </section>

      <section className="story-section" id="story">
        <div className="story-image story-image-dark reveal" data-reveal><Image src="/products/atish.webp" alt="Seraan Atish in a dark botanical setting" fill unoptimized sizes="(max-width: 760px) 100vw, 33vw" /></div>
        <div className="story-copy reveal" data-reveal>
          <p className="kicker">THE HOUSE OF SERAAN</p>
          <h2>A scent that lingers,<br /><em>a story that echoes.</em></h2>
          <p>Seraan Collection creates distinctive fragrances for men, women and everyone—thoughtful compositions, refined presentation and a memorable trail designed to last.</p>
          <a className="line-button" href="#contact">OUR STORY</a>
        </div>
        <div className="story-image story-image-light reveal" data-reveal><Image src="/products/zaheen.webp" alt="Seraan Zaheen fragrance" fill unoptimized sizes="(max-width: 760px) 100vw, 30vw" /></div>
      </section>

      <section className="promise-section" id="promise">
        <div className="promise-heading reveal" data-reveal><p className="kicker">THE SERAAN PROMISE</p><h2>Elegance in every drop.</h2></div>
        <div className="promise-grid">
          <article className="reveal" data-reveal style={{ "--delay": "0ms" } as CSSProperties}><span>✦</span><h3>Premium Quality</h3><p>Carefully considered fragrances with an elegant character and refined presentation.</p></article>
          <article className="reveal" data-reveal style={{ "--delay": "70ms" } as CSSProperties}><span>◷</span><h3>Long Lasting</h3><p>Designed to remain beautifully present from the first impression to the final trail.</p></article>
          <article className="reveal" data-reveal style={{ "--delay": "140ms" } as CSSProperties}><span>◇</span><h3>Personal Service</h3><p>Direct assistance, secure packaging and a streamlined checkout with instant order saving.</p></article>
        </div>
      </section>

      <section className="reviews-section reviews-showcase" id="reviews" aria-labelledby="reviews-title">
        <div className="reviews-showcase-head reveal" data-reveal>
          <p className="kicker">REAL CUSTOMER EXPERIENCES</p>
          <h2 id="reviews-title">Customers are saying</h2>
          <div className="reviews-live-score" aria-label={`${reviewSummary.average || 0} out of 5 from ${reviewSummary.count} live reviews`}>
            <span className="review-stars">★★★★★</span>
            <strong>{ratingLabel}</strong>
            <span>★ ({reviewSummary.count})</span>
            <span className="reviews-verified">✓ {reviewSummary.verified ? `${reviewSummary.verified} verified` : "Verified purchases supported"}</span>
            <span className="live-dot">LIVE</span>
          </div>
          <p>Live ratings from Seraan customers. Add up to three photos; buyers can verify a review using their order number.</p>
        </div>
        <div className="review-insights reveal" data-reveal>
          <div className="review-breakdown">
            {[5,4,3,2,1].map((rating) => {
              const count = Number(reviewSummary.breakdown[String(rating)] || 0);
              const pct = reviewSummary.count ? Math.round((count / reviewSummary.count) * 100) : 0;
              return <div key={rating}><span>{rating}★</span><i><b style={{ width: `${pct}%` }} /></i><strong>{pct}%</strong></div>;
            })}
          </div>
          <div className="review-filters">
            <label><span>FRAGRANCE</span><select value={reviewProductFilter} onChange={(event) => { setReviewProductFilter(event.target.value); setShowAllReviews(false); }}><option>All</option>{products.map((product) => <option key={product.name}>{product.name}</option>)}</select></label>
            <label><span>RATING</span><select value={reviewRatingFilter} onChange={(event) => { setReviewRatingFilter(Number(event.target.value)); setShowAllReviews(false); }}><option value={0}>All ratings</option>{[5,4,3,2,1].map((rating) => <option key={rating} value={rating}>{rating} stars</option>)}</select></label>
          </div>
        </div>
        {reviewSuccess && <p className="review-success" role="status">{reviewSuccess}</p>}
        {reviewLoading && <p className="review-fetch-status" role="status">Loading the latest customer reviews…</p>}
        <div className="review-carousel-shell">
          <button className="review-nav-control left" type="button" aria-label="Previous reviews" onClick={() => reviewsTrackRef.current?.scrollBy({ left: -360, behavior: "smooth" })}><UiIcon name="diamond" /><span>PREV</span></button>
          <div className="review-carousel" ref={reviewsTrackRef} id="reviews-grid">
            {visibleReviews.map((review) => (
              <article className={`review-photo-card ${review.images?.length ? "has-photo" : ""}`} key={review.id}>
                <div className="review-photo">
                  {review.images?.[0] ? <img src={review.images[0]} alt={`Customer review for ${review.product}`} loading="lazy" /> : <Image src={products.find((product) => product.name === review.product)?.image || "/products/atish.webp"} alt={`Seraan ${review.product}`} fill unoptimized sizes="320px" />}
                  {review.images && review.images.length > 1 && <span className="photo-count">+{review.images.length - 1} photo{review.images.length > 2 ? "s" : ""}</span>}
                </div>
                <div className="review-photo-copy">
                  <span className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
                  <blockquote>“{review.content}”</blockquote>
                  <div className="review-photo-person"><strong>{review.name}</strong>{review.verified && <span>✓ VERIFIED PURCHASE</span>}</div>
                  <small>{review.product}{review.city ? ` · ${review.city}` : ""}</small>
                </div>
              </article>
            ))}
            {!visibleReviews.length && <div className="review-filter-empty">No reviews match this filter yet.</div>}
          </div>
          <button className="review-nav-control right" type="button" aria-label="Next reviews" onClick={() => reviewsTrackRef.current?.scrollBy({ left: 360, behavior: "smooth" })}><span>NEXT</span><UiIcon name="diamond" /></button>
        </div>
        <div className="review-actions-row">
          {filteredReviews.length > 10 && <button className="line-button" type="button" onClick={() => setShowAllReviews((current) => !current)}>{showAllReviews ? "SHOW FEWER" : "VIEW ALL REVIEWS"}</button>}
          <button className="review-primary-action" type="button" onClick={openReview}><LinkIcon name="pen" /> WRITE A REVIEW + ADD PHOTOS</button>
        </div>
      </section>

      <section className="contact-section reveal" data-reveal id="contact"><p>NATIONWIDE DELIVERY · PAKISTAN</p><h2>Find the fragrance<br />that feels like you.</h2><a className="icon-link" href={whatsappLink()} target="_blank" rel="noreferrer"><LinkIcon name="whatsapp" /> ORDER ON WHATSAPP</a></section>

      <footer className="site-footer">
        <div className="footer-brand"><a className="wordmark" href="#top"><span>SERAAN</span><small>COLLECTION</small></a><p>Timeless fragrances crafted for individuality, confidence and unforgettable presence.</p></div>
        <div className="footer-links">
          <div><h3>COLLECTION</h3><button type="button" onClick={() => chooseFilter("Men")}>Men</button><button type="button" onClick={() => chooseFilter("Women")}>Women</button><button type="button" onClick={() => chooseFilter("Unisex")}>Unisex</button><button type="button" onClick={() => chooseFilter("Best Sellers")}>Best Sellers</button></div>
          <div><h3>VISIT &amp; CONTACT</h3><p className="footer-icon-row" data-nosnippet><LinkIcon name="location" /><span>Park Town (Official)<br />Khour Road, Fateh Jang</span></p><a className="icon-link" href="tel:+923229553835"><LinkIcon name="phone" /><span>0322 9553835</span></a><a className="icon-link" href="mailto:seraancollections@gmail.com"><LinkIcon name="mail" /><span>seraancollections@gmail.com</span></a></div>
          <div><h3>FOLLOW</h3><a className="icon-link" href="https://www.instagram.com/seraancollections" target="_blank" rel="noreferrer"><LinkIcon name="instagram" /><span>Instagram</span></a><a className="icon-link" href="https://www.facebook.com/profile.php?id=61593624980150" target="_blank" rel="noreferrer"><LinkIcon name="facebook" /><span>Facebook</span></a><a className="icon-link" href={whatsappLink()} target="_blank" rel="noreferrer"><LinkIcon name="whatsapp" /><span>WhatsApp</span></a></div>
          <div className="footer-legal" id="policies" aria-label="Store policies"><h3>POLICIES</h3><button type="button" onClick={() => openPolicy("terms")}>Terms &amp; Conditions</button><button type="button" onClick={() => openPolicy("privacy")}>Privacy Policy</button><button type="button" onClick={() => openPolicy("shipping")}>Shipping Policy</button><button type="button" onClick={() => openPolicy("returns")}>Refund &amp; Return Policy</button></div>
        </div>
        <div className="footer-bottom"><span>© 2026 Seraan Collection</span><span>Elegance in every drop.</span></div>
      </footer>

      <div className={cartOpen ? "cart-backdrop is-open" : "cart-backdrop"} aria-hidden={!cartOpen} onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }}>
        <aside className={cartOpen ? "cart-drawer is-open" : "cart-drawer"} role="dialog" aria-modal="true" aria-labelledby="cart-title" onClick={(event) => event.stopPropagation()}>
          <div className="cart-drawer-head">
            <div><p className="kicker">YOUR SELECTION</p><h2 id="cart-title">Shopping bag</h2></div>
            <button ref={cartCloseButtonRef} type="button" onClick={() => setCartOpen(false)} aria-label="Close shopping bag">×</button>
          </div>
          {cartDetails.length === 0 ? (
            <div className="cart-empty"><span>◇</span><h3>Your bag is empty.</h3><p>Choose a fragrance and it will stay in your bag while you continue browsing.</p><button type="button" onClick={() => { setCartOpen(false); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); }}>EXPLORE THE COLLECTION</button></div>
          ) : (
            <>
              <div className="cart-items">
                {cartDetails.map((item) => (
                  <article className="cart-item" key={`${item.product}-${item.size}`}>
                    <div className="cart-item-image"><Image src={item.productData.image} alt={`Seraan ${item.productData.name}`} fill unoptimized sizes="88px" /></div>
                    <div className="cart-item-copy">
                      <div><p>{item.productData.category.toUpperCase()} · EAU DE PARFUM</p><h3>{item.productData.name}</h3><span>{item.size} ML · {money(item.price)}</span></div>
                      <div className="cart-item-actions">
                        <div className="cart-qty" role="group" aria-label={`${item.productData.name} quantity`}><button type="button" onClick={() => updateCartQuantity(item.product, item.size, item.quantity - 1)} disabled={item.quantity === 1}>−</button><output>{item.quantity}</output><button type="button" onClick={() => updateCartQuantity(item.product, item.size, item.quantity + 1)} disabled={item.quantity === 10}>+</button></div>
                        <button className="cart-remove" type="button" onClick={() => removeCartItem(item.product, item.size)}>REMOVE</button>
                      </div>
                    </div>
                    <strong>{money(item.lineTotal)}</strong>
                  </article>
                ))}
              </div>
              <div className="cart-drawer-footer">
                <div className="delivery-progress"><div><span>Nationwide standard delivery</span><small>Flat delivery charge: {money(cartDeliveryFee)}</small></div></div>
                <div className="cart-subtotal"><span>SUBTOTAL</span><strong>{money(cartSubtotal)}</strong></div>
                <div className="cart-subtotal"><span>DELIVERY</span><strong>{money(cartDeliveryFee)}</strong></div>
                <p>Total includes the Rs. 149 standard delivery charge.</p>
                <a className="cart-checkout-button" href="/checkout">CHECKOUT · {money(cartTotal)}</a>
                <button className="cart-continue" type="button" onClick={() => setCartOpen(false)}>CONTINUE SHOPPING</button>
              </div>
            </>
          )}
        </aside>
      </div>

      {active && (
        <div className={modalOpen ? "modal-backdrop is-open" : "modal-backdrop is-closing"} onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
          <article className={modalOpen ? "product-modal is-open" : "product-modal is-closing"} role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-description" onKeyDown={trapModalFocus} onClick={(event) => event.stopPropagation()}>
            <button ref={closeButtonRef} className="modal-close" type="button" onClick={closeModal} aria-label="Close product details">×</button>
            <div className="modal-image"><Image src={active.image} alt={`Seraan ${active.name}`} fill unoptimized sizes="(max-width: 760px) 100vw, 52vw" /></div>
            <div className="modal-copy">
              <p>{active.category.toUpperCase()} · EAU DE PARFUM</p>
              <h2 id="modal-title">{active.name}</h2>
              <span id="modal-description">{active.description}</span>
              <div className="modal-scent-profile">
                <div className="modal-profile-meta"><span>{active.family}</span><span>{active.longevity}</span><span>{active.projection} projection</span></div>
                <div className="modal-note-pyramid">
                  <article><small>TOP</small><strong>{active.topNotes.join(" · ")}</strong></article>
                  <article><small>HEART</small><strong>{active.heartNotes.join(" · ")}</strong></article>
                  <article><small>BASE</small><strong>{active.baseNotes.join(" · ")}</strong></article>
                </div>
                <div className="modal-wear-guide"><span>BEST FOR</span><strong>{active.bestFor}</strong><small>{active.seasons.join(" · ")} · {active.dayparts.join(" & ")}</small></div>
                <a className="modal-full-profile" href={`/perfumes/${active.slug}`}>VIEW FULL FRAGRANCE PROFILE <UiIcon name="bottle" /></a>
              </div>
              <fieldset className="product-options">
                <legend>SELECT SIZE</legend>
                <div className="size-options">
                  {([40, 50] as const).map((size) => {
                    const price = size === 40 ? active.price40 : active.price50;
                    const selected = selectedSize === size;
                    return <button type="button" className={selected ? "size-option selected" : "size-option"} aria-pressed={selected} onClick={() => setSelectedSize(size)} key={size}><span>{size} ML</span><strong>{money(price)}</strong><small>{selected ? "SELECTED" : size === 40 ? "RECOMMENDED" : "CHOOSE"}</small></button>;
                  })}
                </div>
              </fieldset>
              <div className="quantity-row">
                <div><span id="quantity-label">QUANTITY</span><small>Maximum 10 per order</small></div>
                <div className="quantity-control" role="group" aria-labelledby="quantity-label">
                  <button type="button" aria-label="Decrease quantity" disabled={quantity === 1} onClick={() => setQuantity((current) => Math.max(1, current - 1))}>−</button>
                  <output aria-live="polite" aria-label={`Quantity ${quantity}`}>{quantity}</output>
                  <button type="button" aria-label="Increase quantity" disabled={quantity === 10} onClick={() => setQuantity((current) => Math.min(10, current + 1))}>+</button>
                </div>
              </div>
              {selectedInventory?.tracked && <div className={`modal-stock-note ${selectedOutOfStock ? "out" : Number(selectedInventory.stock || 0) <= selectedInventory.lowStockThreshold ? "low" : ""}`}>{selectedOutOfStock ? "OUT OF STOCK" : Number(selectedInventory.stock || 0) <= selectedInventory.lowStockThreshold ? `LOW STOCK · ${selectedInventory.stock} LEFT` : `IN STOCK · ${selectedInventory.stock} AVAILABLE`}</div>}
              <div className="modal-total"><span>{quantity} × {selectedSize} ML</span><strong>{money(selectedUnitPrice * quantity)}</strong></div>
              <div className="product-purchase-actions">
                <button className="modal-order-button add-to-bag" type="button" disabled={selectedOutOfStock} onClick={() => addToCart(active, selectedSize, quantity)}><LinkIcon name="bag" /> {selectedOutOfStock ? "OUT OF STOCK" : "ADD TO BAG"}</button>
                <button className="modal-buy-now" type="button" disabled={selectedOutOfStock} onClick={() => buyNow(active, selectedSize, quantity)}>{selectedOutOfStock ? "UNAVAILABLE" : "BUY NOW"}</button>
              </div>
              <p className="modal-note">Add multiple fragrances to your bag, then complete delivery details at checkout.</p>
            </div>
          </article>
        </div>
      )}

      {activePolicy && (
        <div className={policyOpen ? "modal-backdrop policy-backdrop is-open" : "modal-backdrop policy-backdrop is-closing"} onMouseDown={(event) => { if (event.target === event.currentTarget) closePolicy(); }}>
          <article className={policyOpen ? "policy-modal is-open" : "policy-modal is-closing"} role="dialog" aria-modal="true" aria-labelledby="policy-title" aria-describedby="policy-summary" onKeyDown={trapModalFocus} onClick={(event) => event.stopPropagation()}>
            <button ref={policyCloseButtonRef} className="modal-close" type="button" onClick={closePolicy} aria-label={`Close ${policies[activePolicy].title}`}>×</button>
            <p className="kicker">SERAAN COLLECTION · STORE POLICY</p>
            <h2 id="policy-title">{policies[activePolicy].title}</h2>
            <p className="policy-updated">Last updated: 17 August 2026</p>
            <p className="policy-summary" id="policy-summary">{policies[activePolicy].summary}</p>
            <div className="policy-content">
              {policies[activePolicy].sections.map((section) => (
                <section key={section.heading}>
                  <h3>{section.heading}</h3>
                  {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                  {section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}
                </section>
              ))}
            </div>
            <div className="policy-contact"><span>Questions about this policy?</span><a href="mailto:seraancollections@gmail.com">seraancollections@gmail.com</a></div>
          </article>
        </div>
      )}

      {reviewOpen && (
        <div className={reviewModalOpen ? "modal-backdrop review-backdrop is-open" : "modal-backdrop review-backdrop is-closing"} onMouseDown={(event) => { if (event.target === event.currentTarget) closeReview(); }}>
          <article className={reviewModalOpen ? "review-modal is-open" : "review-modal is-closing"} role="dialog" aria-modal="true" aria-labelledby="review-title" aria-describedby="review-description" onKeyDown={trapModalFocus} onClick={(event) => event.stopPropagation()}>
            <button ref={reviewCloseButtonRef} className="modal-close" type="button" onClick={closeReview} aria-label="Close review form">×</button>
            <p className="kicker">SHARE YOUR EXPERIENCE</p>
            <h2 id="review-title">Write a review</h2>
            <p id="review-description" className="review-modal-description">Your feedback helps other fragrance lovers choose with confidence. Your review will be published as soon as you submit it.</p>
            <form className="review-form" onSubmit={submitReview}>
              <label className="review-honeypot" aria-hidden="true">Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
              <label className="review-field"><span>FRAGRANCE</span><select value={reviewProduct} onChange={(event) => setReviewProduct(event.target.value)} required><option value="" disabled>Select a product</option>{products.map((product) => <option value={product.name} key={product.name}>{product.name}</option>)}</select></label>
              <fieldset className="rating-field"><legend>YOUR RATING</legend><div>{[1, 2, 3, 4, 5].map((rating) => <button type="button" className={reviewRating >= rating ? "active" : ""} aria-label={`${rating} star${rating === 1 ? "" : "s"}`} aria-pressed={reviewRating === rating} onClick={() => setReviewRating(rating)} key={rating}>★</button>)}</div><output aria-live="polite">{reviewRating} / 5</output></fieldset>
              <div className="review-form-row"><label className="review-field"><span>FIRST NAME</span><input type="text" value={reviewName} onChange={(event) => setReviewName(event.target.value)} maxLength={40} autoComplete="given-name" placeholder="Your first name" required /></label><label className="review-field"><span>CITY <small>OPTIONAL</small></span><input type="text" value={reviewCity} onChange={(event) => setReviewCity(event.target.value)} maxLength={50} autoComplete="address-level2" placeholder="Your city" /></label></div>
              <label className="review-field"><span>YOUR REVIEW</span><textarea value={reviewText} onChange={(event) => setReviewText(event.target.value)} minLength={20} maxLength={500} rows={5} placeholder="Tell us about the scent, longevity, packaging or service…" required /><small>{reviewText.length} / 500 characters</small></label>
              <div className="review-photo-upload">
                <span>ADD PHOTOS <small>OPTIONAL · UP TO 3</small></span>
                <label><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={async (event) => {
                  try { const files = Array.from(event.target.files || []).slice(0, 3); const compressed = await Promise.all(files.map(compressReviewImage)); setReviewImages(compressed); setReviewError(""); } catch (error) { setReviewError(error instanceof Error ? error.message : "Could not prepare those photos."); }
                }} /><b>＋ CHOOSE PHOTOS</b><small>JPG, PNG or WebP · compressed before upload</small></label>
                {reviewImages.length > 0 && <div className="review-preview-grid">{reviewImages.map((image, index) => <div key={index}><img src={image} alt={`Review upload ${index + 1}`} /><button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => setReviewImages((current) => current.filter((_, itemIndex) => itemIndex !== index))}>×</button></div>)}</div>}
              </div>
              <details className="review-verify">
                <summary>VERIFY YOUR PURCHASE <span>OPTIONAL</span></summary>
                <p>Enter your Seraan order number and checkout phone. The Verified Purchase badge appears only when Neon confirms this fragrance was part of that order.</p>
                <div className="review-form-row"><label className="review-field"><span>ORDER NUMBER</span><input value={reviewOrderNumber} onChange={(event) => setReviewOrderNumber(event.target.value)} maxLength={40} placeholder="SRN-..." /></label><label className="review-field"><span>ORDER PHONE</span><input value={reviewOrderPhone} onChange={(event) => setReviewOrderPhone(event.target.value)} maxLength={30} inputMode="tel" placeholder="03xx xxxxxxx" /></label></div>
              </details>
              <label className="review-consent"><input type="checkbox" required /><span>I understand that my review, first name, city and any photos I upload will be published publicly. Verification details are used only to validate the purchase badge.</span></label>
              {reviewError && <p className="review-error" role="alert">{reviewError}</p>}
              <button className="review-submit" type="submit" disabled={reviewSubmitting}>{!reviewSubmitting && <LinkIcon name="send" />}{reviewSubmitting ? "PUBLISHING…" : "PUBLISH REVIEW"}</button>
              <p className="review-form-note">Reviews publish immediately and update the live rating. Review photos are compressed before being stored with the review.</p>
            </form>
          </article>
        </div>
      )}
    </main>
  );
}
