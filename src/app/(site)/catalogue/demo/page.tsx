import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDemoProducts } from "@/lib/catalogue-demo";
import { formatFcfa } from "@/lib/format";

export const metadata: Metadata = {
  title: "Article de démonstration",
  robots: { index: false, follow: false },
};

export default function DemoArticlePage({ searchParams }: PageProps<"/catalogue/demo">) {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <Suspense fallback={null}>
      <DemoArticle searchParams={searchParams} />
    </Suspense>
  );
}

async function DemoArticle({ searchParams }: Pick<PageProps<"/catalogue/demo">, "searchParams">) {
  const { article } = await searchParams;
  const product = (await getDemoProducts()).find((entry) => entry.slug === article);
  if (!product?.demo) notFound();

  return (
    <section className="bg-creme px-4 pt-8 pb-20 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href={`/catalogue?categorie=${product.demo.category}`} className="text-sm font-bold text-ciel-fonce hover:underline">
          Retour au catalogue
        </Link>
        <div className="mt-5 grid items-start gap-8 md:grid-cols-2 md:gap-12">
          <Image unoptimized src={product.demo.image} alt={product.name} width={960} height={960} className="aspect-square w-full rounded-3xl object-contain" />
          <div>
            <h1 className="font-titre text-4xl font-bold text-marine sm:text-5xl">{product.name}</h1>
            <p className="mt-4 font-titre text-3xl font-bold text-marine">{formatFcfa(product.price)}</p>
            <p className="mt-5 text-lg text-gris">{product.description}</p>
            <p className="mt-6 rounded-2xl bg-ciel-pale p-4 text-sm font-bold text-ciel-fonce">
              Article de démonstration · indisponible à la vente.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
