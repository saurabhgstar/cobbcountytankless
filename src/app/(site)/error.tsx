"use client";
export default function E({ reset }: { reset: () => void }) { return <section className="sec t-light sp-m"><div className="wrap narrow"><h1>This page did not load</h1><p>Something went wrong on our side. Try again, or call us if it keeps happening.</p><button className="btn" onClick={reset}>Try again</button></div></section>; }
