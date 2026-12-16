import Link from "next/link";
import { cn } from "@kmodern/ui";
import type { NavNode } from "@/lib/nav";

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function MobileMenuNavigation({
  tree,
  pathname,
  onNavigate,
}: {
  tree: NavNode[];
  pathname: string;
  onNavigate: () => void;
}) {
  const active = (href: string) => isActive(pathname, href);

  return (
    <nav aria-label="پیمایش فروشگاه" className="mx-auto w-full max-w-xl">
      <Link
        href="/products"
        aria-current={active("/products") ? "page" : undefined}
        onClick={onNavigate}
        className={cn(
          "mb-4 flex min-h-12 items-center justify-center rounded-card px-4 py-3 text-center font-bold",
          active("/products")
            ? "bg-flame-100 text-flame-900"
            : "bg-flame-50 text-flame-800 hover:bg-flame-100",
        )}
      >
        همه محصولات
      </Link>

      <ul
        aria-label="دسته‌بندی‌های اصلی"
        className="grid grid-cols-2 items-start gap-3"
      >
        {tree.map((item, index) => {
          const centerLast = tree.length > 1 && tree.length % 2 === 1 && index === tree.length - 1;
          const onlyItem = tree.length === 1 && index === 0;

          return (
            <li
              key={item.id}
              className={cn(
                "min-w-0 overflow-hidden rounded-card border border-plaster bg-plaster/40",
                centerLast && "col-span-2 w-1/2 justify-self-center",
                onlyItem && "col-span-2",
              )}
            >
              <Link
                href={item.href}
                aria-current={active(item.href) ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "flex min-h-12 items-center justify-center px-2 py-2.5 text-center font-bold",
                  active(item.href)
                    ? "bg-flame-50 text-flame-800"
                    : "text-ink hover:bg-plaster",
                )}
              >
                {item.label}
              </Link>
              {item.children.length > 0 && (
                <ul
                  aria-label={`زیرشاخه‌های ${item.label}`}
                  className="border-t border-plaster px-2 py-1.5"
                >
                  {item.children.map((child) => (
                    <li key={child.id}>
                      <Link
                        href={child.href}
                        aria-current={active(child.href) ? "page" : undefined}
                        onClick={onNavigate}
                        className={cn(
                          "flex min-h-10 items-center justify-center rounded-card px-2 py-2 text-center text-sm",
                          active(child.href)
                            ? "bg-flame-50 font-semibold text-flame-800"
                            : "text-ash hover:bg-plaster hover:text-ink",
                        )}
                      >
                        {child.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      <div role="group" aria-label="پیوندهای سریع" className="mt-4 grid grid-cols-2 gap-3">
        <Link
          href="/account"
          aria-current={active("/account") ? "page" : undefined}
          onClick={onNavigate}
          className={cn(
            "flex min-h-12 items-center justify-center rounded-card px-3 py-2.5 text-center text-sm font-semibold",
            active("/account") ? "bg-flame-50 text-flame-800" : "bg-plaster text-ink",
          )}
        >
          حساب من
        </Link>
        <Link
          href="/blog"
          aria-current={active("/blog") ? "page" : undefined}
          onClick={onNavigate}
          className={cn(
            "flex min-h-12 items-center justify-center rounded-card px-3 py-2.5 text-center text-sm font-semibold",
            active("/blog") ? "bg-flame-50 text-flame-800" : "bg-plaster text-ink",
          )}
        >
          وبلاگ
        </Link>
      </div>
    </nav>
  );
}
