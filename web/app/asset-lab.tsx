"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { editions } from "../assets-manifest.json";

const backgrounds = {
  Chalk: "#F0E9D9",
  Mineral: "#84938A",
  Graphite: "#1B1917",
  Checkerboard: "#FFFFFF",
};
type Background = keyof typeof backgrounds;
type Format = "png" | "webp";
const formats = { png: "PNG", webp: "WebP" };

const paths = {
  compare: "M3 5h7v14H3z M14 5h7v14h-7z",
  single: "M5 5h14v14H5z",
  expand: "M14 4h6v6 M20 4l-6 6 M10 20H4v-6 M4 20l6-6",
  previous: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  files: "M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

function size(bytes: number) {
  return (bytes / 1_000_000).toFixed(2) + " MB";
}

export default function AssetLab() {
  const [background, setBackground] = useState<Background>("Chalk");
  const [format, setFormat] = useState<Format>("png");
  const [single, setSingle] = useState(false);
  const [index, setIndex] = useState(0);
  const singleButton = useRef<HTMLButtonElement>(null);

  const visible = single ? [editions[index]] : editions;
  const total = (key: Format) => visible.reduce((sum, item) => sum + item[key].bytes, 0);
  const savings = (100 * (1 - total("webp") / total("png"))).toFixed(1);

  function step(direction: number) {
    setIndex((current) => (current + direction + editions.length) % editions.length);
  }

  return (
    <>
      <header className="border-b border-line">
        <div className="shell flex h-16 items-center justify-between sm:h-19">
          <div className="flex items-center gap-3">
            <svg width="29" height="29" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
              <path d="M1 11 19 2l12 5-18 9z M1 15l12 5 18-9v5l-18 9-12-5z M1 24l12 5 18-9v3l-18 9-12-5z" />
            </svg>
            <span className="text-[17px] font-semibold tracking-[.21em]">STRATA</span>
            <span className="hidden border-l border-line pl-4 text-xs tracking-[.24em] sm:block">MATTER</span>
          </div>
          <div className="label flex items-center gap-2">
            <span className="size-2 rounded-full bg-[#597964]" />
            Local dev
            <span className="ml-3 hidden border-l border-line pl-5 sm:block">Phase 01</span>
          </div>
        </div>
      </header>

      <main className="shell pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3 py-6 sm:py-9">
          <h1 className="font-display text-[clamp(2rem,4.2vw,3.75rem)] leading-none tracking-[-.045em]">
            Asset Lab
          </h1>
          <div className="segments" role="group" aria-label="View">
            <button aria-pressed={!single} onClick={() => setSingle(false)}>
              <Icon name="compare" /> Compare
            </button>
            <button ref={singleButton} aria-pressed={single} onClick={() => setSingle(true)}>
              <Icon name="single" /> Single
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line py-4 sm:py-5">
          <div className="flex items-center gap-5" role="group" aria-label="Background">
            <span className="label hidden lg:block">Background</span>
            <div className="flex items-center gap-1 sm:gap-4">
              {(Object.keys(backgrounds) as Background[]).map((color) => (
                <button key={color} className="swatch" aria-label={color}
                  title={color === "Checkerboard" ? color : color + " " + backgrounds[color]}
                  aria-pressed={background === color} onClick={() => setBackground(color)}>
                  <span className={color === "Checkerboard" ? "checker" : ""}
                    style={{ backgroundColor: backgrounds[color] }} />
                  <span className="hidden md:inline">{color}</span>
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Format" className="flex items-center gap-4">
            <span className="label hidden lg:block">Format</span>
            <div className="segments">
              {(["png", "webp"] as const).map((key) => (
                <button key={key} aria-pressed={format === key} onClick={() => setFormat(key)}>
                  {formats[key]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <section aria-label="Bottle previews" className={single ? "single" : "grid gap-7 md:grid-cols-3 md:gap-5"}>
          {visible.map((edition, position) => (
            <figure key={single ? "single" : edition.id}>
              <div className={"frame" + (background === "Checkerboard" ? " checker" : "")}
                style={{ backgroundColor: backgrounds[background] }}>
                <span className="serial" style={{ color: background === "Graphite" ? "white" : "#1B1917" }}>
                  {edition.id}
                </span>
                <Image unoptimized loading="eager" src={edition[format].url}
                  width={edition.width} height={edition.height}
                  alt={edition.name + " " + edition.id + ", 50 ml bottle, front view"}
                  className="h-full w-full object-contain" />
                {single ? (
                  <>
                    <button className="round left-3" aria-label="Previous edition" onClick={() => step(-1)}>
                      <Icon name="previous" />
                    </button>
                    <button className="round right-3" aria-label="Next edition" onClick={() => step(1)}>
                      <Icon name="next" />
                    </button>
                  </>
                ) : (
                  <button className="round right-3 top-3" aria-label={"Inspect " + edition.name}
                    onClick={() => {
                      setIndex(position);
                      setSingle(true);
                      singleButton.current?.focus();
                    }}>
                    <Icon name="expand" />
                  </button>
                )}
              </div>
              <figcaption className="pt-4" aria-live={single ? "polite" : "off"}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-[clamp(1.45rem,2.1vw,1.9rem)] leading-tight tracking-[-.025em]">
                    {edition.name}
                  </h2>
                  <span className="tag">{formats[format]}</span>
                </div>
                <p className="mt-2 flex items-center gap-3 text-[13px] tabular-nums text-muted">
                  {edition.width} × {edition.height} px
                  <span className="size-[3px] rounded-full bg-current" />
                  {size(edition[format].bytes)}
                  <span className="size-[3px] rounded-full bg-current" />
                  {edition.mode}
                </p>
              </figcaption>
            </figure>
          ))}
        </section>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-[13px] text-muted">
          <p className="flex items-center gap-2" role="status">
            <Icon name="files" />
            {single ? "1 asset" : visible.length + " assets"} · {size(total(format))}
          </p>
          <p>Lossless WebP saves {savings}%</p>
        </div>
      </main>
    </>
  );
}
