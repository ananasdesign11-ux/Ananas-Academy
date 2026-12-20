// موقع ثابت للنشر على GitHub Pages. مسار المستودع يُضبط عبر NEXT_PUBLIC_BASE_PATH (يضبطه سكربت النشر).
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
/** @type {import('next').NextConfig} */
export default { output: 'export', basePath: base, trailingSlash: true, images: { unoptimized: true }, reactStrictMode: true };
