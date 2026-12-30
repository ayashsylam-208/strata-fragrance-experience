"use client";

import { Component, createRef, type ReactNode } from "react";

export function lightweight(collection = false) {
  const device = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  const touch = matchMedia("(pointer: coarse)").matches;
  // On phones the explorer uses depth layers rendered from the original studio.
  // Detail pages retain the scroll-driven renderer on capable devices.
  return (collection && matchMedia("(max-width: 760px), (pointer: coarse) and (max-width: 1024px)").matches)
    || typeof WebGL2RenderingContext === "undefined" || device.connection?.saveData
    || /^(slow-)?2g$/.test(device.connection?.effectiveType ?? "")
    || (touch && ((device.deviceMemory ?? 8) <= 2 || (device.hardwareConcurrency || 8) <= 2));
}

// Keep the browser-rendered scene and all controls outside the optional 3D tree.
export class AdaptiveScene extends Component<{ children: ReactNode }> {
  state = { enabled: false, failed: false };
  private marker = createRef<HTMLSpanElement>();
  private cleanup?: () => void;

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidMount() {
    const root = this.marker.current!.closest<HTMLElement>("[data-stage]")!;
    const fallback = () => {
      root.dataset.fallback = "";
      delete root.dataset.ready;
      delete root.dataset.studio;
      this.setState({ failed: true });
    };
    if (lightweight(root.hasAttribute("data-home"))) return fallback();
    const timer = window.setTimeout(() => {
      if (!root.dataset.ready) fallback();
    }, 6000);
    root.addEventListener("scene-failed", fallback);
    const frame = requestAnimationFrame(() => this.setState({ enabled: true }));
    this.cleanup = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      root.removeEventListener("scene-failed", fallback);
    };
  }

  componentWillUnmount() { this.cleanup?.(); }

  render() {
    return <><span hidden ref={this.marker} />{this.state.enabled && !this.state.failed && this.props.children}</>;
  }
}
