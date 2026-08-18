import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: "https://seraancollections.com/sitemap.xml",
    host: "https://seraancollections.com",
  };
}
