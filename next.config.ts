/** @type {import('next').NextConfig} */
const nextConfig = {
  // Le commit mis en ligne (Netlify le donne au build), joint aux rapports
  // d'erreur (src/lib/erreurs.ts) pour savoir quelle version a planté.
  // Personne ne peut afficher le site dans une page piégée (24/12/2026) ; la carte du voyage reste dans la nôtre.
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ] }];
  },
  env: { NEXT_PUBLIC_BUILD_ID: (process.env.COMMIT_REF ?? "local").slice(0, 7) },
};

export default nextConfig;
