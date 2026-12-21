import { buildSitemapXml, sitemapXmlResponse } from "@/lib/seo/sitemap-data"

export const dynamic = "force-dynamic"

export async function GET() {
    return sitemapXmlResponse(await buildSitemapXml())
}
