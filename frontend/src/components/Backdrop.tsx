/**
 * The colour behind every screen: clean paper with a few soft fields of the
 * brand's colours drifting slowly across it. As the page scrolls the fields
 * slide a little, so the screen has some depth. Nothing moves for someone who
 * has asked their device for less motion.
 */

import { useEffect, useRef } from "react";

import { lessMotion } from "./Motion";

export function Backdrop() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || lessMotion()) return;
    let frame = 0;
    const paint = () => {
      frame = 0;
      // How far down the page we are, capped so the fields never slide out of view.
      node.style.setProperty("--scroll", String(Math.min(window.scrollY, 1600)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    paint();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="backdrop" aria-hidden="true">
      <span className="backdrop__layer backdrop__layer--far">
        <span className="backdrop__field backdrop__field--1" />
        <span className="backdrop__field backdrop__field--3" />
      </span>
      <span className="backdrop__layer backdrop__layer--near">
        <span className="backdrop__field backdrop__field--2" />
        <span className="backdrop__field backdrop__field--4" />
      </span>
      <span className="backdrop__grid" />
    </div>
  );
}
