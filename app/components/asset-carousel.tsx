"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const assets = [
  {
    name: "Warehouse receipts",
    image: "/brand/warehouse-receipts.webp",
    status: "Current prototype",
    description: "A warehouse receipt can identify stored commodity inventory. In the current Tethx devnet prototype, an authorized issuer registers a receipt identity, and an owner and lender can approve one active collateral pledge against it.",
    detail: "The protocol records the receipt commitment and pledge state. It does not independently inspect the warehouse or establish legal title.",
  },
  {
    name: "Commercial invoices",
    image: "/brand/commercial-invoices.webp",
    status: "Future opportunity",
    description: "An invoice identity could help participating lenders coordinate whether a receivable is already committed as collateral.",
    detail: "Invoice issuance, debtor verification, and financing workflows are not implemented in this prototype.",
  },
  {
    name: "Industrial equipment",
    image: "/brand/industrial-equipment.webp",
    status: "Future opportunity",
    description: "Equipment identities could make financing commitments easier to check across participating systems.",
    detail: "Equipment registries, appraisals, and legal liens are not integrated.",
  },
  {
    name: "Vehicles",
    image: "/brand/vehicles.webp",
    status: "Future opportunity",
    description: "A verified vehicle identity could one day support a shared record of active financing commitments.",
    detail: "Vehicle ownership and registration systems are not connected to Tethx.",
  },
  {
    name: "Business inventory",
    image: "/brand/business-inventory.webp",
    status: "Future opportunity",
    description: "Inventory identities could help organizations avoid conflicting commitments against the same stock.",
    detail: "Stock counts, custody, and inventory management integrations are not implemented.",
  },
  {
    name: "Real estate",
    image: "/brand/real-estate.webp",
    status: "Future opportunity",
    description: "Property identities could support a shared view of collateral commitments among participating institutions.",
    detail: "Tethx does not connect to land registries or establish title, priority, or legal enforceability.",
  },
] as const;

export function AssetCarousel() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touching, setTouching] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [selected, setSelected] = useState<(typeof assets)[number] | null>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (selected && dialog && !dialog.open) dialog.showModal();
  }, [selected]);

  const running = visible && !paused && !hovered && !focused && !touching && !selected && !reducedMotion;
  const cards = (duplicate: boolean) => assets.map(asset => (
    <article className="asset-gallery-item" role="listitem" key={`${duplicate ? "copy" : "original"}-${asset.name}`}>
      <button className="asset-gallery-card" type="button" tabIndex={duplicate ? -1 : 0} onClick={() => setSelected(asset)} aria-label={`Explore ${asset.name}, ${asset.status}`}>
        <span className="asset-gallery-photo"><Image src={asset.image} alt="" fill loading={duplicate ? "lazy" : "eager"} sizes="(max-width: 600px) 77vw, (max-width: 900px) 58vw, 425px" /></span>
        <span className="asset-gallery-caption"><strong>{asset.name}</strong><span>{asset.status}</span></span>
      </button>
    </article>
  ));

  return <div className="asset-carousel" aria-label="Potential collateral asset categories">
    <div className="asset-carousel-toolbar"><p>Explore each asset category</p><button type="button" className="asset-carousel-toggle" onClick={() => setPaused(value => !value)} aria-pressed={paused}>{paused ? "Play carousel" : "Pause carousel"} <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span></button></div>
    <div ref={viewportRef} className="asset-gallery" data-running={running} data-reduced-motion={reducedMotion} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }} onPointerDown={event => { if (event.pointerType === "touch") setTouching(true) }} onPointerUp={() => setTouching(false)} onPointerCancel={() => setTouching(false)}>
      <div className="asset-gallery-track"><div className="asset-gallery-set" role="list">{cards(false)}</div><div className="asset-gallery-set" role="list" aria-hidden="true">{cards(true)}</div></div>
    </div>
    <p className="gallery-hint">SELECT AN ASSET TO EXPLORE ITS POTENTIAL ↗</p>
    <dialog ref={dialogRef} className="asset-detail" onClose={() => setSelected(null)} onClick={event => { if (event.target === dialogRef.current) dialogRef.current?.close() }} aria-labelledby="asset-detail-title">
      {selected && <><div className="asset-detail-photo"><Image src={selected.image} alt="" fill loading="eager" sizes="(max-width: 700px) 90vw, 45vw" /></div><div className="asset-detail-copy"><div className="asset-detail-top"><span>{selected.status}</span><button type="button" onClick={() => dialogRef.current?.close()} aria-label="Close asset details">✕</button></div><h3 id="asset-detail-title">{selected.name}</h3><p>{selected.description}</p><div className="asset-detail-status"><strong>Implementation status</strong><p>{selected.detail}</p></div>{selected.status === "Current prototype" && <Link href="/assets/new" onClick={() => dialogRef.current?.close()}>Explore receipt registration ↗</Link>}</div></>}
    </dialog>
  </div>;
}
