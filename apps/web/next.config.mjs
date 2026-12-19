/** @type {import('next').NextConfig} */
export default {
  transpilePackages: ["@gym/core", "@gym/sender", "@gym/whatsapp"],
  serverExternalPackages: ["@electric-sql/pglite", "exceljs", "postgres"],
};
