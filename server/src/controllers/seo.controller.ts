import { Request, Response, NextFunction } from 'express';
import { Doctor } from '../models/Doctor.js';
import { LabPackage } from '../models/LabPackage.js';
import { ENV } from '../config/env.js';

export class SeoController {
  static async getSitemapXml(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const baseUrl = ENV.PUBLIC_DOMAIN.replace(/\/$/, '');

      const [doctors, packages] = await Promise.all([
        Doctor.find({ isPublished: true }, 'slug updatedAt'),
        LabPackage.find({ isPublished: true }, 'slug updatedAt')
      ]);

      const staticRoutes = [
        { loc: `${baseUrl}/`, priority: '1.0', changefreq: 'daily' },
        { loc: `${baseUrl}/about`, priority: '0.8', changefreq: 'weekly' },
        { loc: `${baseUrl}/doctors`, priority: '0.9', changefreq: 'daily' },
        { loc: `${baseUrl}/lab-packages`, priority: '0.9', changefreq: 'weekly' },
        { loc: `${baseUrl}/contact`, priority: '0.9', changefreq: 'weekly' }
      ];

      const doctorUrls = doctors.map((doc) => ({
        loc: `${baseUrl}/doctors/${doc.slug}`,
        lastmod: (doc.updatedAt || new Date()).toISOString().split('T')[0],
        priority: '0.8',
        changefreq: 'daily'
      }));

      const packageUrls = packages.map((pkg) => ({
        loc: `${baseUrl}/lab-packages#${pkg.slug}`,
        lastmod: (pkg.updatedAt || new Date()).toISOString().split('T')[0],
        priority: '0.7',
        changefreq: 'weekly'
      }));

      const today = new Date().toISOString().split('T')[0];

      let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
      xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

      for (const route of staticRoutes) {
        xml += `  <url>\n`;
        xml += `    <loc>${route.loc}</loc>\n`;
        xml += `    <lastmod>${today}</lastmod>\n`;
        xml += `    <changefreq>${route.changefreq}</changefreq>\n`;
        xml += `    <priority>${route.priority}</priority>\n`;
        xml += `  </url>\n`;
      }

      for (const item of doctorUrls) {
        xml += `  <url>\n`;
        xml += `    <loc>${item.loc}</loc>\n`;
        xml += `    <lastmod>${item.lastmod}</lastmod>\n`;
        xml += `    <changefreq>${item.changefreq}</changefreq>\n`;
        xml += `    <priority>${item.priority}</priority>\n`;
        xml += `  </url>\n`;
      }

      for (const item of packageUrls) {
        xml += `  <url>\n`;
        xml += `    <loc>${item.loc}</loc>\n`;
        xml += `    <lastmod>${item.lastmod}</lastmod>\n`;
        xml += `    <changefreq>${item.changefreq}</changefreq>\n`;
        xml += `    <priority>${item.priority}</priority>\n`;
        xml += `  </url>\n`;
      }

      xml += `</urlset>`;

      res.header('Content-Type', 'application/xml');
      res.status(200).send(xml);
    } catch (error) {
      next(error);
    }
  }

  static async getRobotsTxt(req: Request, res: Response): Promise<void> {
    const sitemapUrl = `${ENV.PUBLIC_DOMAIN.replace(/\/$/, '')}/sitemap.xml`;
    const robots = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /admin/*',
      'Disallow: /api/',
      'Disallow: /api/*',
      '',
      `Sitemap: ${sitemapUrl}`
    ].join('\n');

    res.header('Content-Type', 'text/plain');
    res.status(200).send(robots);
  }
}
