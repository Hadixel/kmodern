interface BrowserHistory {
  length: number;
}

interface OrderRouter {
  back: () => void;
  push: (href: string) => void;
}

export function navigateOrderBack(history: BrowserHistory, router: OrderRouter): void {
  if (history.length > 1) {
    router.back();
  } else {
    router.push("/orders");
  }
}
