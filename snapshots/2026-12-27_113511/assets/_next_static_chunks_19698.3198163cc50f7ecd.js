"use strict";(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[19698],{97317:(e,t,i)=>{i.d(t,{BT:()=>b,KJ:()=>p,Sg:()=>v});var r=i(21967),n=i(29493),o=i(31431),a=i(37811);let l=a.env.NEXT_PUBLIC_JUP_REFERRAL_ACCOUNT||"9VjBWxGnJMzDaRxFHLWjDwRZcCpcH5cq8G5V4o1ymecj",p="3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq",s="pond-terminal-overrides",u=`
  #jupiter-plugin .h-\\[550px\\]:has(div.absolute.top-0.left-0.h-full svg.text-success) {
    height: auto !important;
  }
  #jupiter-plugin div.absolute.top-0.left-0.h-full:has(svg.text-success),
  #jupiter-plugin div.flex.flex-col.h-full.w-full.px-2:has(svg.text-success) {
    display: none !important;
  }
`,d=`
  /* The entire header row (Jupiter branding + refresh button) is removed. */
  #jupiter-plugin div.mt-2.h-7 { display: none !important; }
  #jupiter-plugin > span { display: none !important; }
  /* Quote-details block under the CTA (Rate / Platform Fee / Network Fee). */
  #jupiter-plugin form div.mt-4.space-y-4 { display: none !important; }
  .max-w-\\[360px\\] { max-width: none !important; }
  /* Fit the terminal to its content: the plugin hardcodes h-[550px], but with
     the header/footer/details rows removed the form is ~360px. Overlay
     screens (token search, confirmations) render absolutely with h-full and
     would collapse to 0 under height:auto, so the fixed height is restored
     via :has() whenever one is open. */
  .h-\\[550px\\] { height: auto !important; max-height: 550px; }
  .h-\\[550px\\]:has(div.absolute.top-0.left-0.h-full:not([data-aqua-hidden])) { height: 550px !important; }
  #jupiter-plugin { background-color: transparent !important; }
  /* the stock wrapper vertically centers the widget in its box; pin the
     whole surface to the top instead (horizontal centering kept) */
  div.flex.items-center.justify-center:has(#jupiter-plugin) {
    align-items: flex-start !important;
  }
  #jupiter-plugin { justify-content: flex-start !important; }
  /* ...and the bg-black on the outer scroll wrapper around it. */
  div.bg-black:has(> #jupiter-plugin) { background-color: transparent !important; }

  /* Focused input panel: the stock focus-within ring (border-primary/50 +
     shadow-swap-input-dark) reads as a harsh 1px indigo outline. Swap it
     for a soft aqua-violet halo that matches the shell accents. */
  #jupiter-plugin form div.bg-module.group:focus-within {
    border-color: rgba(123, 63, 228, 0.28) !important;
    box-shadow:
      0 0 0 1px rgba(123, 63, 228, 0.10),
      0 0 22px rgba(123, 63, 228, 0.13),
      inset 0 0 20px rgba(123, 63, 228, 0.05) !important;
  }

  /* Real negative space at the flip seam. The stock button fakes a cutout
     with a 3px border painted in the background color; instead, matching
     half-circle masks on the two panels punch a genuine hole (backdrop
     shows through). Circle center = the 4px seam's midpoint (2px off each
     panel edge, x 50%); the \xb10.5px stop pair antialiases the arc. Radius
     clears the borderless button with a few px of breathing room. Masks
     clip the panels' own paint only — the focus glow follows the arc. */
  #jupiter-plugin form div.bg-module:has(+ div.relative.z-10) {
    -webkit-mask-image: radial-gradient(circle at 50% calc(100% + 2px), transparent 27.5px, #000 28.5px);
    mask-image: radial-gradient(circle at 50% calc(100% + 2px), transparent 27.5px, #000 28.5px);
  }
  #jupiter-plugin form div.relative.z-10 + div.bg-module {
    -webkit-mask-image: radial-gradient(circle at 50% -2px, transparent 27.5px, #000 28.5px);
    mask-image: radial-gradient(circle at 50% -2px, transparent 27.5px, #000 28.5px);
  }
  /* the mask IS the ring now — drop the painted fake; fill matches the
     panels' plate color so the button reads as part of the surface */
  #jupiter-plugin form div.h-8.w-8.rounded-full {
    border: 0 !important;
    background: rgba(5, 5, 5, 0.5) !important;
  }
  /* mobile shrinks the flip button to 38px — keep the hole proportional */
  @media (max-width: 480px) {
    #jupiter-plugin form div.bg-module:has(+ div.relative.z-10) {
      -webkit-mask-image: radial-gradient(circle at 50% calc(100% + 2px), transparent 23.5px, #000 24.5px);
      mask-image: radial-gradient(circle at 50% calc(100% + 2px), transparent 23.5px, #000 24.5px);
    }
    #jupiter-plugin form div.relative.z-10 + div.bg-module {
      -webkit-mask-image: radial-gradient(circle at 50% -2px, transparent 23.5px, #000 24.5px);
      mask-image: radial-gradient(circle at 50% -2px, transparent 23.5px, #000 24.5px);
    }
  }

  /* Token-select buttons: pill shape with a larger 32px token icon. The
     :has(img.object-cover) guard keeps the refresh/swap buttons untouched,
     and !important beats the img's inline max-width/max-height (20px). */
  #jupiter-plugin form button.bg-interactive:has(img.object-cover) {
    border-radius: 9999px;
    padding: 0.625rem 0.5rem;
  }
  #jupiter-plugin form button.bg-interactive:has(img.object-cover) > div:first-child {
    height: 32px;
    width: 32px;
  }
  #jupiter-plugin form button.bg-interactive:has(img.object-cover) img.object-cover {
    width: 32px;
    height: 32px;
    max-width: 32px !important;
    max-height: 32px !important;
  }
  #jupiter-plugin form button.bg-interactive:has(img.object-cover) > div.font-semibold {
    margin-left: 0.25rem;
  }

  /* Swap / Connect Wallet CTA, after Jupiter's own "Connect" look (dark
     button, accent-colored label) but keeping Pond's purple as the accent:
     py-5 text-lg font-medium leading-none, label in --jupiter-plugin-primary
     (#7B3FE4) on a near-black purple-tinted fill. */
  /* CTA wrapper: the stock px-2 gutter widens to px-3 */
  #jupiter-plugin form div.w-full.px-2:has(> button.rounded-xl) {
    padding-left: 0.75rem !important;
    padding-right: 0.75rem !important;
  }
  #jupiter-plugin form button.rounded-xl {
    /* solid-fill CTA (reference button, green hue swapped to Pond purple) */
    background-color: rgb(123, 63, 228) !important;
    border-radius: 8px !important;
    height: 68px;
    transition: background-color 0.15s ease, transform 0.05s ease;
    /* the stock mt-4 gap reads loose against the aqua panes — tighten to
       the mt-1 rhythm every other pane uses */
    margin-top: 0.25rem !important;
  }
  #jupiter-plugin form button.rounded-xl:hover:not(:disabled) {
    background-color: rgba(123, 63, 228, 0.9) !important;
  }
  #jupiter-plugin form button.rounded-xl:active:not(:disabled) {
    transform: scale(0.98);
  }
  #jupiter-plugin form button.rounded-xl > div.p-5 {
    /* kept byte-identical to aquaswap's .aqua-cta — one button look;
       label at text-lg on the bumped scale (!important outranks the
       global .text-md bump rule, which is also important) */
    padding: 0;
    height: 68px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.294rem !important;
    line-height: 1 !important;
    font-weight: 600;
    color: #fff;
  }

  /* Flip-arrow row: pull BOTH panels in tighter around the circle (on top
     of the plugin's -my-3). The +2px offsets compensate the h-7-step button
     shrink below so the 4px panel seam — and with it the mask geometry and
     the side bands of negative space — stays exactly the same. */
  #jupiter-plugin form div.relative.z-10.flex.justify-center {
    margin-bottom: calc(-1.5rem + 2px) !important;
    margin-top: calc(-1.5rem + 2px);
  }

  /* Swap-direction flip arrows: 2x icon (20px -> 40px), circle scaled to
     keep the same padding ratio around it. Shrunk on mobile where the full
     circle dominates the stacked panels. */
  #jupiter-plugin form div.relative.z-10 svg[viewBox="0 0 21 22"] {
    width: 30px;
    height: 30px;
  }
  /* one Tailwind step down from the previous 52px (h-8 -> h-7 delta) */
  #jupiter-plugin form div.relative.z-10 div.h-8.w-8 {
    height: 48px;
    width: 48px;
  }
  @media (max-width: 480px) {
    #jupiter-plugin form div.relative.z-10 svg[viewBox="0 0 21 22"] {
      width: 28px;
      height: 28px;
    }
    #jupiter-plugin form div.relative.z-10 div.h-8.w-8 {
      height: 38px;
      width: 38px;
    }
  }

  /* Global 15% font-size bump: the plugin sizes all copy with Tailwind's
     fixed-rem text-* classes, so each step is rescaled (line-heights too,
     to keep the vertical rhythm). Unclassed text inherits the root bump. */
  #jupiter-plugin { font-size: 1.15rem; }
  #jupiter-plugin .text-xs { font-size: 0.863rem !important; line-height: 1.15rem !important; }
  #jupiter-plugin .text-sm { font-size: 1.006rem !important; line-height: 1.438rem !important; }
  #jupiter-plugin .text-base { font-size: 1.15rem !important; line-height: 1.725rem !important; }
  #jupiter-plugin .text-md { font-size: 1.15rem !important; line-height: 1.725rem !important; }
  #jupiter-plugin .text-lg { font-size: 1.294rem !important; line-height: 2.013rem !important; }
  #jupiter-plugin .text-xl { font-size: 1.438rem !important; line-height: 2.013rem !important; }
  #jupiter-plugin .text-2xl { font-size: 1.725rem !important; line-height: 2.3rem !important; }

  /* Token panels (and any other bg-module surface): Pond's translucent
     dark fill. The plugin's own rule is rgba(var(--jupiter-plugin-module,
     16,23,31), opacity) but computes transparent here, so both the variable
     and an explicit color are pinned. */
  #jupiter-plugin { --jupiter-plugin-module: 5, 5, 5; }
  #jupiter-plugin .bg-module { background-color: rgba(5, 5, 5, 0.5) !important; }

  /* Token panels: amount input on the left, token pill on the right
     (the plugin renders the pill column first — reverse it), with the
     fiat value re-seated under the pill. CSS-only on purpose: physically
     moving these nodes would break the plugin's React reconciliation. */
  #jupiter-plugin form div.bg-module > div.flex:has(input) {
    flex-direction: row-reverse;
    position: relative;
    /* reserve the fiat line INSIDE the panel — the fiat span is re-seated
       into this space (bottom-anchored, not top-offset: a top offset spilled
       the value past the panel edge whenever the row ran shorter). */
    padding-bottom: 1.5rem;
  }
  #jupiter-plugin form div.bg-module > div.flex:has(input) input {
    text-align: left;
    font-size: 32px !important;
    letter-spacing: -0.6px;
  }
  /* mobile: long receive amounts collide with the token pill at 32px, and
     the label row (aqua's "Pay on <net>" seat + this balance readout) needs
     smaller type to share one line */
  @media (max-width: 480px) {
    #jupiter-plugin form div.bg-module > div.flex:has(input) input {
      font-size: 21px !important;
      letter-spacing: -0.3px;
    }
    #jupiter-plugin form div.bg-module > div.flex.justify-between span {
      font-size: 11.5px !important;
    }
  }
  /* Panels breathe: the stock gap-y-2 opens to gap-y-4. */
  #jupiter-plugin form div.bg-module { row-gap: 1rem !important; }
  /* When the fiat estimate populates (the plugin flips its inline opacity
     to 1) the panel grows a touch — animated via the row's padding. */
  #jupiter-plugin form div.bg-module > div.flex:has(input) {
    transition: padding-bottom 0.25s ease;
  }
  #jupiter-plugin form div.bg-module > div.flex:has(input):has(> div.w-full > span[style*="opacity: 1"]) {
    padding-bottom: 2.25rem;
  }

  /* fiat estimate: bottom-LEFT under the input (was right), marked ≈ */
  #jupiter-plugin form div.bg-module > div.flex:has(input) > div.w-full > span {
    position: absolute;
    left: 0;
    bottom: 0;
  }
  #jupiter-plugin form div.bg-module > div.flex:has(input) > div.w-full > span::before {
    content: '≈ ';
  }
  /* Balance readout: the token symbol after the amount is redundant (the
     pill right below names the token) — the amount span carries
     translate="no", the symbol span doesn't. Amount reads at a fixed 12px
     (!important outranks the bumped .text-xs rule). */
  #jupiter-plugin form div.flex.space-x-1.text-xs:has(> svg[viewBox="0 0 11 11"]) {
    font-size: 12px !important;
  }
  #jupiter-plugin form div.flex.space-x-1.text-xs:has(> svg[viewBox="0 0 11 11"]) > span:not([translate]) {
    display: none !important;
  }

  /* The 20px warnings-slot row: gone entirely when empty (dead vertical
     space); when it has content it sizes to that content instead of the
     fixed 20px. */
  #jupiter-plugin form div.h-\\[20px\\]:empty { display: none !important; }
  #jupiter-plugin form div.h-\\[20px\\]:not(:empty) { height: auto !important; }

  /* Label rows (You Pay / You Receive + balance): breathing room under them
     on both panels. */
  #jupiter-plugin form div.bg-module > div.flex.justify-between {
    margin-bottom: 7px;
  }
  /* Section labels: the plugin's own text is hidden (layout space kept) —
     the aquaswap shell seats its clickable "Pay on <network>" /
     "Receive on <network>" controls over these exact slots. */
  #jupiter-plugin form div.bg-module .justify-between > div:first-child {
    visibility: hidden;
  }

  /* ---- token selector (Select Token overlay) --------------------------
     The stock overlay renders airy card rows on pure black. Restyled to the
     Pond system: near-black surface, flat compact rows with a soft hover,
     "Name \xb7 address" merged onto one metadata line, amounts prominent. */
  #jupiter-plugin div.absolute.top-0.left-0.h-full.bg-black,
  #jupiter-plugin div.absolute.top-0.left-0.h-full > div.bg-black {
    background-color: #0b0b0f !important;
  }
  /* search: quiet module field, full row width */
  #jupiter-plugin div.absolute.top-0.left-0.h-full div.bg-module {
    background-color: rgba(255, 255, 255, 0.04) !important;
    border: 1px solid rgba(255, 255, 255, 0.06);
    width: calc(100% - 2.5rem) !important;
    margin-left: auto;
    margin-right: auto;
  }
  /* room under the search for the aquaswap quick-pick chips (rendered by the
     shell OUTSIDE the shadow root — this only reserves the row) */
  #jupiter-plugin div.absolute.top-0.left-0.h-full div.bg-module + * {
    margin-top: 3rem !important;
  }
  /* header: one unified line — the aquaswap chain strip (outside the shadow
     root) sits left; the plugin's back control moves right (flex order, no
     DOM moves) and is reskinned from arrow to the pond X close glyph. The
     "Select Token" title is dropped for space. */
  #jupiter-plugin div.absolute.top-0.left-0.h-full div.flex.w-full.justify-between > div:nth-child(2) {
    display: none;
  }
  #jupiter-plugin div.absolute.top-0.left-0.h-full div.flex.w-full.justify-between > div:first-child {
    order: 3;
    margin-right: 0.5rem;
  }
  #jupiter-plugin div.absolute.top-0.left-0.h-full div.flex.w-full.justify-between > div:first-child svg {
    display: none;
  }
  #jupiter-plugin div.absolute.top-0.left-0.h-full div.flex.w-full.justify-between > div:first-child::before {
    content: '';
    display: block;
    width: 24px;
    height: 24px;
    background-color: currentColor;
    -webkit-mask: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6 6.4 5z"/></svg>') center / 20px 20px no-repeat;
    mask: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6 6.4 5z"/></svg>') center / 20px 20px no-repeat;
    opacity: 0.75;
  }
  /* rows: card fill -> flat row + hover, tighter vertical rhythm */
  #jupiter-plugin li.bg-interactive {
    background-color: transparent !important;
    border-radius: 10px;
    margin-top: 0 !important;
    margin-bottom: 0 !important;
    padding-top: 0.55rem;
    padding-bottom: 0.55rem;
  }
  #jupiter-plugin li.bg-interactive:hover {
    background-color: rgba(255, 255, 255, 0.05) !important;
  }
  /* merge name + address chip into one dim metadata line */
  #jupiter-plugin li .flex-1.min-w-0 > div.flex.flex-col { display: block; }
  #jupiter-plugin li .flex-1.min-w-0 > div.flex.flex-col > p.text-xs { display: inline; }
  #jupiter-plugin li .flex-1.min-w-0 > div.flex.flex-col > div.z-10 {
    display: inline-flex;
    vertical-align: middle;
    margin-left: 0.4rem;
  }
  #jupiter-plugin li .flex-1.min-w-0 a.bg-black\\/25 {
    background-color: transparent !important;
    padding: 0 !important;
    opacity: 0.55;
  }
  /* right column: balance prominent, fiat dim below it */
  #jupiter-plugin li div.text-right > span {
    font-size: 1.006rem;
    font-weight: 500;
    color: rgba(255, 255, 255, 0.9);
  }
`,h={Selling:"You Pay",Buying:"You Receive"};function m(e){for(let t of Array.from(e.querySelectorAll("form div"))){if(0!==t.children.length)continue;let e=t.textContent?.trim(),i=e&&h[e];i&&(t.textContent=i)}}let c=0,g={"Pending Approval":"Preparing Swap"};function f(e){let t=e.querySelector("form button.rounded-xl span"),i=t?.textContent;t&&i&&("Loading"===i?t.textContent=Date.now()<=c?"Getting Best Quote":"Swap":g[i]&&(t.textContent=g[i]))}function x(e){for(let t of Array.from(e.querySelectorAll("span"))){if(t.textContent?.trim()!=="Platform Fee")continue;let e=t.closest("div.justify-between");e&&"none"!==e.style.display&&(e.style.display="none")}}function b({wallet:e,onRequestConnectWallet:t,outputMint:i=p,inputMint:h="So11111111111111111111111111111111111111112",initialAmount:g,onFormUpdate:v,onSwapSuccess:w,suppressSuccessScreen:y=!1,targetId:k="pond-jupiter-terminal",className:j}){let T=(0,o.useRef)(t),z=(0,o.useRef)(v),C=(0,o.useRef)(w),S=(0,o.useRef)(null),E=(0,o.useRef)(void 0);T.current=t,z.current=v,C.current=w;let R=(0,o.useMemo)(()=>{let e;return{initialInputMint:h,initialOutputMint:i,...g&&Number(g)>0?{initialAmount:g}:{},referralAccount:l,referralFee:Number.isFinite(e=Number(a.env.NEXT_PUBLIC_JUP_REFERRAL_FEE_BPS))&&e>0?Math.min(255,Math.max(50,Math.round(e))):91+Math.floor(10*Math.random())}},[h,i,g]);return(0,o.useEffect)(()=>{(0,n.init)({displayMode:"integrated",integratedTargetId:k,defaultExplorer:"Solscan",formProps:R,enableWalletPassthrough:!0,passthroughWalletContextState:e,onRequestConnectWallet:()=>{T.current()},onFormUpdate:e=>{e.fromValue!==E.current&&(E.current=e.fromValue,Number(e.fromValue)>0&&(c=Date.now()+4e3)),z.current?.(e)},onSuccess:({txid:e})=>{if(e&&S.current!==e){let t,i;S.current=e,C.current?.(e),y&&(t=0,i=()=>{let e=function(e){let t=document.getElementById(e);if(!t)return null;for(let e of Array.from(t.querySelectorAll("div")))if(e.shadowRoot)return e.shadowRoot;return null}(k),r=Array.from(e?.querySelectorAll("button")??[]).find(e=>/swap more/i.test(e.textContent??""));r?r.click():(t+=1)<20&&window.setTimeout(i,50)},window.setTimeout(i,0))}}});let t=function(e,t=!1){let i=null,r=()=>{let r=document.getElementById(e);if(!r)return!1;for(let e of Array.from(r.querySelectorAll("div"))){let r=e.shadowRoot;if(r){if(!r.getElementById(s)){let e=document.createElement("style");e.id=s,e.textContent=d+(t?u:""),r.appendChild(e)}return m(r),x(r),f(r),(i=new MutationObserver(()=>{m(r),x(r),f(r)})).observe(r,{subtree:!0,childList:!0,characterData:!0}),!0}}return!1};if(r())return()=>{i?.disconnect()};let n=window.setInterval(()=>{r()&&window.clearInterval(n)},200),o=window.setTimeout(()=>{window.clearInterval(n)},15e3);return()=>{window.clearInterval(n),window.clearTimeout(o),i?.disconnect()}}(k,y);return()=>{t(),(0,n.close)()}},[k,R,y]),(0,o.useEffect)(()=>{(0,n.syncProps)({enableWalletPassthrough:!0,passthroughWalletContextState:e})},[e]),(0,r.jsx)("div",{id:k,className:j})}function v(){let e=()=>{try{document.dispatchEvent(new Event("visibilitychange")),window.dispatchEvent(new Event("visibilitychange")),window.dispatchEvent(new Event("focus"))}catch{}};e(),setTimeout(e,2500)}}}]);