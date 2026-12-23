(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[6620],{2213:(e,t,n)=>{"use strict";let a,i;n.d(t,{r:()=>tn});var r,s,o,l,c,d,u,h,w,m,p,g,f,y,M,b,L,j,v,C,I=n(71021),S=n(79366),E=n(25948),x=n(1650),N=n(7825),T=n(79289),z=n(42443),A=n(97122),D=n(64978),k=n(98747),O=n(46345);n(72065);var _=n(37257),U=n(34906);let R="ERROR_FORBIDDEN_WALLET_BASE_URL",W="ERROR_SESSION_CLOSED",P="ERROR_LOOPBACK_ACCESS_BLOCKED",Y="ERROR_ASSOCIATION_CANCELLED";class H extends Error{data;code;constructor(...e){const[t,n,a]=e;super(n),this.code=t,this.data=a,this.name="SolanaMobileWalletAdapterError"}}class Q extends Error{data;code;jsonRpcMessageId;constructor(...e){const[t,n,a,i]=e;super(a),this.code=n,this.data=i,this.jsonRpcMessageId=t,this.name="SolanaMobileWalletAdapterProtocolError"}}function Z(e,t){let n=window.btoa(String.fromCharCode.call(null,...e));return t?n.replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""):n}function F(e){return new Uint8Array(window.atob(e).split("").map(e=>e.charCodeAt(0)))}async function V(e,t){let n=await crypto.subtle.exportKey("raw",e),a=await crypto.subtle.sign({hash:"SHA-256",name:"ECDSA"},t,n),i=new Uint8Array(n.byteLength+a.byteLength);return i.set(new Uint8Array(n),0),i.set(new Uint8Array(a),n.byteLength),i}let B="solana:cloneAuthorization";async function G(e,t,n){var a,i,r;let s=e.domain??window.location.host,o=t.accounts[0].address,l=(i={...e,domain:s,address:(a=F(o),(0,U.BC)().decode(a))},r=(0,_.d4)(i),window.btoa(r)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""),c=F((await n("sign_messages",{addresses:[o],payloads:[l]})).signed_payloads[0]),d=Z(c.slice(0,c.length-64)),u=Z(c.slice(c.length-64));return{address:o,signed_message:0==d.length?l:d,signature:u}}async function K(e,t,n){let a=function(e){if(e>=0x100000000)throw Error("Outbound sequence number overflow. The maximum sequence number is 32-bytes.");let t=new ArrayBuffer(4);return new DataView(t).setUint32(0,e,!1),new Uint8Array(t)}(t),i=new Uint8Array(12);crypto.getRandomValues(i);let r=await crypto.subtle.encrypt(J(a,i),n,new TextEncoder().encode(e)),s=new Uint8Array(a.byteLength+i.byteLength+r.byteLength);return s.set(new Uint8Array(a),0),s.set(new Uint8Array(i),a.byteLength),s.set(new Uint8Array(r),a.byteLength+i.byteLength),s}async function q(e,t){let n=e.slice(0,4),i=e.slice(4,16),r=e.slice(16),s=await crypto.subtle.decrypt(J(n,i),t,r);return(void 0===a&&(a=new TextDecoder("utf-8")),a).decode(s)}function J(e,t){return{additionalData:e,iv:t,name:"AES-GCM",tagLength:128}}async function $(){return await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},!1,["sign"])}async function X(){return await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},!1,["deriveKey","deriveBits"])}function ee(e){if(e<49152||e>65535)throw new H("ERROR_ASSOCIATION_PORT_OUT_OF_RANGE",`Association port number must be between 49152 and 65535. ${e} given.`,{port:e});return e}function et(e){return e.replace(/(^\/+|\/+$)/g,"").split("/")}async function en(e,t,n,a=["v1"]){let i=ee(t),r=function(e){let t="",n=new Uint8Array(e),a=n.byteLength;for(let e=0;e<a;e++)t+=String.fromCharCode(n[e]);return window.btoa(t)}(await crypto.subtle.exportKey("raw",e)),s=function(e,t){let n=null;if(t){try{n=new URL(t)}catch{}if(n?.protocol!=="https:")throw new H(R,"Base URLs supplied by wallets must be valid `https` URLs")}return n||=new URL("solana-wallet:/"),new URL(e.startsWith("/")?e:[...et(n.pathname),...et(e)].join("/"),n)}("v1/associate/local",n);return s.searchParams.set("association",r.replace(/[/+=]/g,e=>({"/":"_","+":"-","=":"."})[e])),s.searchParams.set("port",`${i}`),a.forEach(e=>{s.searchParams.set("v",e)}),s}async function ea(e,t){return K(JSON.stringify(e),e.id,t)}async function ei(e,t){let n=JSON.parse(await q(e,t));if(Object.hasOwnProperty.call(n,"error"))throw new Q(n.id,n.error.code,n.error.message);return n}async function er(e,t,n){let[a,i]=await Promise.all([crypto.subtle.exportKey("raw",t),crypto.subtle.importKey("raw",e.slice(0,65),{name:"ECDH",namedCurve:"P-256"},!1,[])]),r=await crypto.subtle.deriveBits({name:"ECDH",public:i},n,256),s=await crypto.subtle.importKey("raw",r,"HKDF",!1,["deriveKey"]);return await crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:new Uint8Array(a),info:new Uint8Array},s,{name:"AES-GCM",length:128},!1,["encrypt","decrypt"])}async function es(e,t){let n=JSON.parse(await q(e,t)),a="legacy";if(Object.hasOwnProperty.call(n,"v"))switch(n.v){case 1:case"1":case"v1":a="v1";break;case"legacy":a="legacy";break;default:throw new H("ERROR_INVALID_PROTOCOL_VERSION",`Unknown/unsupported protocol version: ${n.v}`)}return{protocol_version:a}}let eo=null;async function el(e){if("https:"===e.protocol)window.location.assign(e);else try{switch(1*(-1===navigator.userAgent.indexOf("Firefox/"))){case 0:null==eo&&((eo=document.createElement("iframe")).style.display="none",document.body.appendChild(eo)),eo.contentWindow.location.href=e.toString();break;case 1:{let t=new Promise((e,t)=>{function n(){clearTimeout(i),window.removeEventListener("blur",a)}function a(){n(),e()}window.addEventListener("blur",a);let i=setTimeout(()=>{n(),t()},3e3)});window.location.assign(e),await t}}}catch(e){throw new H("ERROR_WALLET_NOT_FOUND","Found no installed wallet that supports the mobile wallet protocol.")}}async function ec(e,t){let n=ee(49152+Math.floor(16384*Math.random())),a=await en(e,n,t);return await el(a),n}let ed=[150,150,200,500,500,750,750,1e3];function eu(e){return new DataView(e).getUint32(0,!1)}async function eh(e){let t,n,a,i;if("u"<typeof window||!0!==window.isSecureContext)throw new H("ERROR_SECURE_CONTEXT_REQUIRED","The mobile wallet adapter protocol must be used in a secure context (`https`).");let r=await $(),s=await ec(r.publicKey,e?.baseUri),o=`ws://localhost:${s}/solana-wallet`,l=(i=[...ed],()=>i.length>1?i.shift():i[0]),c=1,d=0,u={__type:"disconnected"},h=!1;return{close:()=>{n.close(),a()},wallet:new Promise((e,i)=>{let s,w,m={},p=async()=>{if("connecting"!==u.__type)return void console.warn(`Expected adapter state to be \`connecting\` at the moment the websocket opens. Got \`${u.__type}\`.`);n.removeEventListener("open",p);let{associationKeypair:e}=u,t=await X();n.send(await V(t.publicKey,e.privateKey)),u={__type:"hello_req_sent",associationPublicKey:e.publicKey,ecdhPrivateKey:t.privateKey}},g=e=>{e.wasClean?u={__type:"disconnected"}:i(new H(W,`The wallet session dropped unexpectedly (${e.code}: ${e.reason}).`,{closeEvent:e})),s()},f=async e=>{s(),Date.now()-t>=3e4?i(new H("ERROR_SESSION_TIMEOUT",`Failed to connect to the wallet websocket at ${o}.`)):(await new Promise(e=>{let t=l();w=window.setTimeout(e,t)}),M())},y=async t=>{let a=await t.data.arrayBuffer();switch(u.__type){case"connecting":if(0!==a.byteLength)throw Error("Encountered unexpected message while connecting");let s=await X();n.send(await V(s.publicKey,r.privateKey)),u={__type:"hello_req_sent",associationPublicKey:r.publicKey,ecdhPrivateKey:s.privateKey};break;case"connected":try{let e=a.slice(0,4),t=eu(e);if(t!==d+1)throw Error("Encrypted message has invalid sequence number");d=t;let n=await ei(a,u.sharedSecret),i=m[n.id];delete m[n.id],i.resolve(n.result)}catch(e){if(e instanceof Q){let t=m[e.jsonRpcMessageId];delete m[e.jsonRpcMessageId],t.reject(e)}else throw e}break;case"hello_req_sent":{var o,l;if(0===a.byteLength){let e=await X();n.send(await V(e.publicKey,r.privateKey)),u={__type:"hello_req_sent",associationPublicKey:r.publicKey,ecdhPrivateKey:e.privateKey};break}let t=await er(a,u.associationPublicKey,u.ecdhPrivateKey),s=a.slice(65),w=0!==s.byteLength?await (async()=>{let e=eu(s.slice(0,4));if(e!==d+1)throw Error("Encrypted message has invalid sequence number");return d=e,es(s,t)})():{protocol_version:"legacy"};u={__type:"connected",sharedSecret:t,sessionProperties:w};let p=(o=w.protocol_version,l=async(e,a)=>{let i=c++;return n.send(await ea({id:i,jsonrpc:"2.0",method:e,params:a??{}},t)),new Promise((t,n)=>{m[i]={resolve(a){switch(e){case"authorize":case"reauthorize":{let{wallet_uri_base:e}=a;if(null!=e)try{let t;try{t=new URL(e)}catch{throw new H(R,"Invalid base URL supplied by wallet")}if("https:"!==t.protocol)throw new H(R,"Base URLs supplied by wallets must be valid `https` URLs")}catch(e){n(e);return}}}t(a)},reject:n}})},new Proxy({},{get:(e,t)=>"then"===t?null:(null==e[t]&&(e[t]=async function(e){let{method:n,params:a}=function(e,t,n){let a=t,i=e.toString().replace(/[A-Z]/g,e=>`_${e.toLowerCase()}`).toLowerCase();switch(e){case"authorize":{let{chain:e}=a;if("legacy"===n){switch(e){case"solana:testnet":e="testnet";break;case"solana:devnet":e="devnet";break;case"solana:mainnet":e="mainnet-beta";break;default:e=a.cluster}a.cluster=e}else{switch(e){case"testnet":case"devnet":e=`solana:${e}`;break;case"mainnet-beta":e="solana:mainnet"}a.chain=e}}case"reauthorize":{let{auth_token:e,identity:t}=a;e&&("legacy"===n?(i="reauthorize",a={auth_token:e,identity:t}):i="authorize")}}return{method:i,params:a}}(t,e,o),i=await l(n,a);return"authorize"===n&&a.sign_in_payload&&!i.sign_in_result&&(i.sign_in_result=await G(a.sign_in_payload,i,l)),function(e,t,n){if("getCapabilities"===e)switch(n){case"legacy":{let e=["solana:signTransactions"];return!0===t.supports_clone_authorization&&e.push(B),{...t,features:e}}case"v1":return{...t,supports_sign_and_send_transactions:!0,supports_clone_authorization:t.features.includes(B)}}return t}(t,i,o)}),e[t]),defineProperty:()=>!1,deleteProperty:()=>!1}));h=!0;try{e(p)}catch(e){i(e)}}}};a=()=>{n.removeEventListener("message",y),s(),h||i(new H(W,"The wallet session was closed before connection.",{closeEvent:new CloseEvent("socket was closed before connection")}))};let M=()=>{s&&s(),u={__type:"connecting",associationKeypair:r},void 0===t&&(t=Date.now()),(n=new WebSocket(o,["com.solana.mobilewalletadapter.v1"])).addEventListener("open",p),n.addEventListener("close",g),n.addEventListener("error",f),n.addEventListener("message",y),s=()=>{window.clearTimeout(w),n.removeEventListener("open",p),n.removeEventListener("close",g),n.removeEventListener("error",f),n.removeEventListener("message",y)}};M()})}}var ew=n(60390),em=n(80956);let ep=`
<div class="mobile-wallet-adapter-embedded-loading-indicator" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div data-modal-close style="position: absolute; width: 100%; height: 100%;"></div>
    <div class="mobile-wallet-adapter-embedded-loading-container">
        <div class="mobile-wallet-adapter-embedded-loading-animation"></div>
    </div>
</div>
`,eg=`
.mobile-wallet-adapter-embedded-loading-indicator {
    display: flex; /* Use flexbox to center content */
    justify-content: center; /* Center horizontally */
    align-items: start; /* Center vertically */
    position: fixed; /* Stay in place */
    z-index: 1; /* Sit on top */
    left: 0;
    top: 0;
    width: 100%; /* Full width */
    height: 100%; /* Full height */
    background-color: rgba(0,0,0,0.4); /* Black w/ opacity */
    overflow-y: auto; /* enable scrolling */
}

.mobile-wallet-adapter-embedded-loading-container {
    display: flex;
    margin: auto;
}

.mobile-wallet-adapter-embedded-loading-animation {
    position: relative;
    left: -9999px;
    width: 10px;
    height: 10px;
    border-radius: 5px;
    background-color: var(--spinner-color);
    color: var(--spinner-color);
    box-shadow: 9984px 0 0 0 var(--spinner-color), 
                9999px 0 0 0 var(--spinner-color), 
                10014px 0 0 0 var(--spinner-color);
    animation: dot-typing 1.5s infinite linear;
}

@keyframes dot-typing {
    0% {
        box-shadow: 9984px 0 0 0 var(--spinner-color), 
                    9999px 0 0 0 var(--spinner-color), 
                    10014px 0 0 0 var(--spinner-color);
    }
    16.667% {
        box-shadow: 9984px -10px 0 0 var(--spinner-color), 
                    9999px 0 0 0 var(--spinner-color), 
                    10014px 0 0 0 var(--spinner-color);
    }
    33.333% {
        box-shadow: 9984px 0 0 0 var(--spinner-color), 
                    9999px 0 0 0 var(--spinner-color), 
                    10014px 0 0 0 var(--spinner-color);
    }
    50% {
        box-shadow: 9984px 0 0 0 var(--spinner-color), 
                    9999px -10px 0 0 var(--spinner-color), 
                    10014px 0 0 0 var(--spinner-color);
    }
    66.667% {
        box-shadow: 9984px 0 0 0 var(--spinner-color), 
                    9999px 0 0 0 var(--spinner-color), 
                    10014px 0 0 0 var(--spinner-color);
    }
    83.333% {
        box-shadow: 9984px 0 0 0 var(--spinner-color), 
                    9999px 0 0 0 var(--spinner-color), 
                    10014px -10px 0 0 var(--spinner-color);
    }
    100% {
        box-shadow: 9984px 0 0 0 var(--spinner-color), 
                    9999px 0 0 0 var(--spinner-color), 
                    10014px 0 0 0 var(--spinner-color);
    }
}
`;class ef{#e=null;#t={};#n=!1;dom=null;constructor(){this.init=this.init.bind(this),this.#e=document.getElementById("mobile-wallet-adapter-embedded-root-ui")}async init(){console.log("Injecting modal"),this.#a()}open=()=>{console.debug("Modal open"),this.#i(),this.#e&&(this.#e.style.display="flex")};close=e=>{console.debug("Modal close"),this.#r(),this.#e&&(this.#e.style.display="none"),this.#t.close?.forEach(t=>t(e))};addEventListener(e,t){return this.#t[e]?.push(t)||(this.#t[e]=[t]),()=>this.removeEventListener(e,t)}removeEventListener(e,t){this.#t[e]=this.#t[e]?.filter(e=>t!==e)}#a(){if(this.dom)return;this.#e=document.createElement("div"),this.#e.id="mobile-wallet-adapter-embedded-root-ui",this.#e.innerHTML=ep,this.#e.style.display="none";let e=document.createElement("style");e.id="mobile-wallet-adapter-embedded-modal-styles",e.textContent=eg;let t=document.createElement("div");this.dom=t.attachShadow({mode:"closed"}),t.style.setProperty("--spinner-color","#FFFFFF"),this.dom.appendChild(e),this.dom.appendChild(this.#e),document.body.appendChild(t)}#i(){!this.#e||this.#n||([...this.#e.querySelectorAll("[data-modal-close]")].forEach(e=>e?.addEventListener("click",e=>{this.close(e)})),window.addEventListener("load",this.close),document.addEventListener("keydown",this.#s),this.#n=!0)}#r(){!this.#n||(window.removeEventListener("load",this.close),document.removeEventListener("keydown",this.#s),this.#e&&([...this.#e.querySelectorAll("[data-modal-close]")].forEach(e=>e?.removeEventListener("click",this.close)),this.#n=!1))}#s=e=>{"Escape"===e.key&&this.close(e)}}let ey=`
<div class="mobile-wallet-adapter-embedded-modal-container" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div data-modal-close style="position: absolute; width: 100%; height: 100%;"></div>
	<div class="mobile-wallet-adapter-embedded-modal-card">
		<div>
			<button data-modal-close class="mobile-wallet-adapter-embedded-modal-close">
				<svg width="14" height="14">
					<path d="M 6.7125,8.3036995 1.9082,13.108199 c -0.2113,0.2112 -0.4765,0.3168 -0.7957,0.3168 -0.3192,0 -0.5844,-0.1056 -0.7958,-0.3168 C 0.1056,12.896899 0,12.631699 0,12.312499 c 0,-0.3192 0.1056,-0.5844 0.3167,-0.7958 L 5.1212,6.7124995 0.3167,1.9082 C 0.1056,1.6969 0,1.4317 0,1.1125 0,0.7933 0.1056,0.5281 0.3167,0.3167 0.5281,0.1056 0.7933,0 1.1125,0 1.4317,0 1.6969,0.1056 1.9082,0.3167 L 6.7125,5.1212 11.5167,0.3167 C 11.7281,0.1056 11.9933,0 12.3125,0 c 0.3192,0 0.5844,0.1056 0.7957,0.3167 0.2112,0.2114 0.3168,0.4766 0.3168,0.7958 0,0.3192 -0.1056,0.5844 -0.3168,0.7957 L 8.3037001,6.7124995 13.1082,11.516699 c 0.2112,0.2114 0.3168,0.4766 0.3168,0.7958 0,0.3192 -0.1056,0.5844 -0.3168,0.7957 -0.2113,0.2112 -0.4765,0.3168 -0.7957,0.3168 -0.3192,0 -0.5844,-0.1056 -0.7958,-0.3168 z" />
				</svg>
			</button>
		</div>
		<div class="mobile-wallet-adapter-embedded-modal-content"></div>
	</div>
</div>
`,eM=`
.mobile-wallet-adapter-embedded-modal-container {
    display: flex; /* Use flexbox to center content */
    justify-content: center; /* Center horizontally */
    align-items: center; /* Center vertically */
    position: fixed; /* Stay in place */
    z-index: 1; /* Sit on top */
    left: 0;
    top: 0;
    width: 100%; /* Full width */
    height: 100%; /* Full height */
    background-color: rgba(0,0,0,0.4); /* Black w/ opacity */
    overflow-y: auto; /* enable scrolling */
}

.mobile-wallet-adapter-embedded-modal-card {
    display: flex;
    flex-direction: column;
    margin: auto 20px;
    max-width: 780px;
    padding: 20px;
    border-radius: 24px;
    background: #ffffff;
    font-family: "Inter Tight", "PT Sans", Calibri, sans-serif;
    transform: translateY(-200%);
    animation: slide-in 0.5s forwards;
}

@keyframes slide-in {
    100% { transform: translateY(0%); }
}

.mobile-wallet-adapter-embedded-modal-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    cursor: pointer;
    background: #e4e9e9;
    border: none;
    border-radius: 50%;
}

.mobile-wallet-adapter-embedded-modal-close:focus-visible {
    outline-color: red;
}

.mobile-wallet-adapter-embedded-modal-close svg {
    fill: #546266;
    transition: fill 200ms ease 0s;
}

.mobile-wallet-adapter-embedded-modal-close:hover svg {
    fill: #fff;
}
`,eb=`
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:ital,wght@0,100..900;1,100..900&display=swap" rel="stylesheet">
`;class eL{#e=null;#t={};#n=!1;dom=null;constructor(){this.init=this.init.bind(this),this.#e=document.getElementById("mobile-wallet-adapter-embedded-root-ui")}async init(){console.log("Injecting modal"),this.#a()}open=()=>{console.debug("Modal open"),this.#i(),this.#e&&(this.#e.style.display="flex")};close=e=>{console.debug("Modal close"),this.#r(),this.#e&&(this.#e.style.display="none"),this.#t.close?.forEach(t=>t(e))};addEventListener(e,t){return this.#t[e]?.push(t)||(this.#t[e]=[t]),()=>this.removeEventListener(e,t)}removeEventListener(e,t){this.#t[e]=this.#t[e]?.filter(e=>t!==e)}#a(){if(document.getElementById("mobile-wallet-adapter-embedded-root-ui")){this.#e||(this.#e=document.getElementById("mobile-wallet-adapter-embedded-root-ui"));return}this.#e=document.createElement("div"),this.#e.id="mobile-wallet-adapter-embedded-root-ui",this.#e.innerHTML=ey,this.#e.style.display="none";let e=this.#e.querySelector(".mobile-wallet-adapter-embedded-modal-content");e&&(e.innerHTML=this.contentHtml);let t=document.createElement("style");t.id="mobile-wallet-adapter-embedded-modal-styles",t.textContent=eM+this.contentStyles;let n=document.createElement("div");n.innerHTML=eb,this.dom=n.attachShadow({mode:"closed"}),this.dom.appendChild(t),this.dom.appendChild(this.#e),document.body.appendChild(n)}#i(){!this.#e||this.#n||([...this.#e.querySelectorAll("[data-modal-close]")].forEach(e=>e?.addEventListener("click",this.close)),window.addEventListener("load",this.close),document.addEventListener("keydown",this.#s),this.#n=!0)}#r(){!this.#n||(window.removeEventListener("load",this.close),document.removeEventListener("keydown",this.#s),this.#e&&([...this.#e.querySelectorAll("[data-modal-close]")].forEach(e=>e?.removeEventListener("click",this.close)),this.#n=!1))}#s=e=>{"Escape"===e.key&&this.close(e)}}function ej(e){return window.btoa(String.fromCharCode.call(null,...e))}function ev(e){return new Uint8Array(window.atob(e).split("").map(e=>e.charCodeAt(0)))}class eC extends eL{contentStyles=eS;contentHtml=eI;initWithCallback(e){super.init(),this.#o(e)}#o(e){let t=this.dom?.getElementById("mobile-wallet-adapter-launch-action"),n=async()=>{t?.removeEventListener("click",n),this.close(),e()};t?.addEventListener("click",n)}}let eI=`
<svg class="mobile-wallet-adapter-embedded-modal-launch-icon" width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M21.6 48C7.2 48 0 40.8 0 26.4V21.6C0 7.2 7.2 0 21.6 0H26.4C40.8 0 48 7.2 48 21.6V26.4C48 40.8 40.8 48 26.4 48H21.6Z" fill="#15994E"/>
    <mask id="mask0_189_522" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="8" y="8" width="32" height="32">
        <rect x="8" y="8" width="32" height="32" fill="#D9D9D9"/>
    </mask>
    <g mask="url(#mask0_189_522)">
        <mask id="mask1_189_522" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="8" y="8" width="32" height="32">
            <rect x="8" y="8" width="32" height="32" fill="#D9D9D9"/>
        </mask>
        <g mask="url(#mask1_189_522)">
            <path d="M22.1092 26.1208L19.4498 23.4615C19.1736 23.1851 18.8253 23.0468 18.4048 23.0468C17.9846 23.0468 17.6363 23.1851 17.3598 23.4615C17.0836 23.7377 16.9468 24.0861 16.9495 24.5065C16.9522 24.9267 17.0916 25.275 17.3678 25.5512L21.0405 29.2238C21.3463 29.5276 21.7031 29.6795 22.1108 29.6795C22.5184 29.6795 22.8742 29.5276 23.1782 29.2238L30.5918 21.8098C30.8683 21.5336 31.0065 21.1867 31.0065 20.7692C31.0065 20.3514 30.8683 20.0044 30.5918 19.7282C30.3156 19.4517 29.9673 19.3135 29.5468 19.3135C29.1266 19.3135 28.7784 19.4517 28.5022 19.7282L22.1092 26.1208ZM23.9998 37.6042C22.113 37.6042 20.3425 37.2473 18.6885 36.5335C17.0343 35.8197 15.5954 34.8512 14.3718 33.6278C13.1485 32.4043 12.18 30.9654 11.4662 29.3112C10.7524 27.6572 10.3955 25.8867 10.3955 23.9998C10.3955 22.113 10.7524 20.3425 11.4662 18.6885C12.18 17.0343 13.1485 15.5954 14.3718 14.3718C15.5954 13.1485 17.0343 12.18 18.6885 11.4662C20.3425 10.7524 22.113 10.3955 23.9998 10.3955C25.8867 10.3955 27.6572 10.7524 29.3112 11.4662C30.9654 12.18 32.4043 13.1485 33.6278 14.3718C34.8512 15.5954 35.8197 17.0343 36.5335 18.6885C37.2473 20.3425 37.6042 22.113 37.6042 23.9998C37.6042 25.8867 37.2473 27.6572 36.5335 29.3112C35.8197 30.9654 34.8512 32.4043 33.6278 33.6278C32.4043 34.8512 30.9654 35.8197 29.3112 36.5335C27.6572 37.2473 25.8867 37.6042 23.9998 37.6042Z" fill="white"/>
        </g>
    </g>
</svg>
<div class="mobile-wallet-adapter-embedded-modal-title">Ready to connect!</div>
<div>
    <button data-modal-action id="mobile-wallet-adapter-launch-action" class="mobile-wallet-adapter-embedded-modal-launch-action">
        Connect Wallet
    </button>
</div>
`,eS=`
.mobile-wallet-adapter-embedded-modal-close {
    display: none;
}
.mobile-wallet-adapter-embedded-modal-content {
    text-align: center;
    min-width: 300px;
}
.mobile-wallet-adapter-embedded-modal-launch-icon {
    margin-top: 24px;
}
.mobile-wallet-adapter-embedded-modal-title {
    margin: 18px 100px 30px 100px;
    color: #000000;
    font-size: 2.75em;
    font-weight: 600;
}
.mobile-wallet-adapter-embedded-modal-launch-action {
    display: block;
    width: 100%;
    height: 56px;
    font-size: 1.25em;
    background: #000000;
    color: #FFFFFF;
    border-radius: 18px;
}
/* Smaller screens */
@media all and (max-width: 600px) {
    .mobile-wallet-adapter-embedded-modal-title {
        font-size: 1.5em;
        margin-right: 12px;
        margin-left: 12px;
    }
}
`;class eE extends eL{contentStyles=eN;get contentHtml(){let e=!function(){let e="u">typeof document&&document.referrer.startsWith("android-app://");if("u"<typeof window)return e;let t=window.matchMedia("(display-mode: standalone)").matches,n=window.matchMedia("(display-mode: fullscreen)").matches,a=window.matchMedia("(display-mode: minimal-ui)").matches;return e||t||n||a}()?"Tap the lock or settings icon in the address bar to open site settings":"Long press the app icon on your home screen to open site settings";return ex.replace("{{PERMISSION_INSTRUCTION_DETAIL}}",e)}async init(){super.init(),this.#o()}#o(){let e=this.dom?.getElementById("mobile-wallet-adapter-launch-action"),t=async n=>{e?.removeEventListener("click",t),this.close(n)};e?.addEventListener("click",t)}}let ex=`
<div class="mobile-wallet-adapter-embedded-modal-header">
    Local Wallet Connection
</div>
<svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M21.6 48C7.2 48 0 40.8 0 26.4V21.6C0 7.2 7.2 0 21.6 0H26.4C40.8 0 48 7.2 48 21.6V26.4C48 40.8 40.8 48 26.4 48H21.6Z" fill="#ED1515"/>
    <mask id="mask0_147_1364" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="8" y="8" width="32" height="32">
        <rect x="8" y="8" width="32" height="32" fill="#D9D9D9"/>
    </mask>
    <g mask="url(#mask0_147_1364)">
        <path d="M20.1398 36.2705C19.7363 36.2705 19.3508 36.1945 18.9835 36.0425C18.6162 35.8907 18.2916 35.674 18.0098 35.3922L12.6072 29.9895C12.3254 29.7077 12.1086 29.3832 11.9568 29.0158C11.8048 28.6485 11.7288 28.2631 11.7288 27.8595V20.1395C11.7288 19.736 11.8048 19.3505 11.9568 18.9832C12.1086 18.6158 12.3254 18.2913 12.6072 18.0095L18.0098 12.6068C18.2916 12.3251 18.6162 12.1083 18.9835 11.9565C19.3508 11.8045 19.7363 11.7285 20.1398 11.7285H27.8598C28.2634 11.7285 28.6488 11.8045 29.0162 11.9565C29.3835 12.1083 29.708 12.3251 29.9898 12.6068L35.3925 18.0095C35.6743 18.2913 35.891 18.6158 36.0428 18.9832C36.1948 19.3505 36.2708 19.736 36.2708 20.1395V27.8595C36.2708 28.2631 36.1948 28.6485 36.0428 29.0158C35.891 29.3832 35.6743 29.7077 35.3925 29.9895L29.9898 35.3922C29.708 35.674 29.3835 35.8907 29.0162 36.0425C28.6488 36.1945 28.2634 36.2705 27.8598 36.2705H20.1398ZM20.1732 33.2372H27.8265L33.2375 27.8262V20.1728L27.8265 14.7618H20.1732L14.7622 20.1728V27.8262L20.1732 33.2372ZM23.9998 25.9538L26.7868 28.7408C27.0473 29.0013 27.3729 29.1302 27.7638 29.1275C28.1549 29.1248 28.4807 28.9933 28.7412 28.7328C29.0016 28.4724 29.1318 28.1466 29.1318 27.7555C29.1318 27.3646 29.0016 27.039 28.7412 26.7785L25.9542 23.9995L28.7412 21.2125C29.0016 20.9521 29.1318 20.6264 29.1318 20.2355C29.1318 19.8444 29.0016 19.5186 28.7412 19.2582C28.4807 18.9977 28.1549 18.8675 27.7638 18.8675C27.3729 18.8675 27.0473 18.9977 26.7868 19.2582L23.9998 22.0452L21.2128 19.2582C20.9524 18.9977 20.628 18.8675 20.2398 18.8675C19.8514 18.8675 19.5269 18.9977 19.2665 19.2582C19.006 19.5186 18.8758 19.8444 18.8758 20.2355C18.8758 20.6264 19.006 20.9521 19.2665 21.2125L22.0455 23.9995L19.2585 26.7865C18.998 27.047 18.8692 27.3713 18.8718 27.7595C18.8745 28.148 19.006 28.4724 19.2665 28.7328C19.5269 28.9933 19.8527 29.1235 20.2438 29.1235C20.6347 29.1235 20.9604 28.9933 21.2208 28.7328L23.9998 25.9538Z" fill="black"/>
    </g>
</svg>
<div class="mobile-wallet-adapter-embedded-modal-title">
    Your wallet connection is blocked
</div>
<div id="mobile-wallet-adapter-local-launch-message" class="mobile-wallet-adapter-embedded-modal-subtitle">
    Visit site settings in the address bar and allow "Apps on Device".
</div>

<div class="mobile-wallet-adapter-embedded-modal-divider"><hr></div>
<div class="mobile-wallet-adapter-embedded-modal-footer">
    <div class="mobile-wallet-adapter-embedded-modal-details">
        <!-- Clickable header (label associated with the checkbox) -->
      	<label for="collapsible-1" class="mobile-wallet-adapter-embedded-modal-details-collapsible-header">
            <!-- Hidden checkbox to track state -->
            <input type="checkbox" id="collapsible-1" class="mobile-wallet-adapter-embedded-modal-details-collapsible-input">
            <span class="mobile-wallet-adapter-embedded-modal-details-collapsible-header-label">
              See details
            </span>
            <svg class="mobile-wallet-adapter-embedded-modal-details-collapsible-header-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <mask id="mask0_147_1382" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
                <rect width="24" height="24" fill="#D9D9D9"/>
              </mask>
              <g mask="url(#mask0_147_1382)">
                <path d="M11.9999 17.0811C11.8506 17.0811 11.7087 17.0563 11.5741 17.0067C11.4395 16.957 11.3162 16.8762 11.2042 16.7643L6.57924 12.1393C6.36801 11.9281 6.26656 11.667 6.27489 11.3561C6.28322 11.0453 6.39301 10.7842 6.60424 10.573C6.81547 10.3618 7.08069 10.2561 7.39989 10.2561C7.71909 10.2561 7.9843 10.3618 8.19554 10.573L11.9999 14.3773L15.8292 10.548C16.0405 10.3368 16.3015 10.2353 16.6124 10.2436C16.9233 10.252 17.1843 10.3618 17.3955 10.573C17.6068 10.7842 17.7124 11.0494 17.7124 11.3686C17.7124 11.6878 17.6068 11.9531 17.3955 12.1643L12.7955 16.7643C12.6836 16.8762 12.5603 16.957 12.4257 17.0067C12.2911 17.0563 12.1492 17.0811 11.9999 17.0811Z" fill="black"/>
              </g>
            </svg>
      	</label>
        
        <!-- Content to show/hide -->
        <ul class="mobile-wallet-adapter-embedded-modal-details-collapsible-content">
            <li>{{PERMISSION_INSTRUCTION_DETAIL}}</li>
            <li>Allow "Apps on Device"</li>
        </ul>
    </div>
</div>
<div>
    <button data-modal-action id="mobile-wallet-adapter-launch-action" class="mobile-wallet-adapter-embedded-modal-launch-action">
        Got it
    </button>
</div>
`,eN=`
.mobile-wallet-adapter-embedded-modal-close {
    display: none;
}
.mobile-wallet-adapter-embedded-modal-content {
    text-align: center;
}
.mobile-wallet-adapter-embedded-modal-header {
    margin: 18px auto 30px auto;
    color: #7D9093;
    font-size: 1.0em;
    font-weight: 500;
}
.mobile-wallet-adapter-embedded-modal-title {
    margin: 18px 100px auto 100px;
    color: #000000;
    font-size: 2.75em;
    font-weight: 600;
}
.mobile-wallet-adapter-embedded-modal-subtitle {
    margin: 12px 60px 30px 60px;
    color: #7D9093;
    font-size: 1.25em;
    font-weight: 400;
}
.mobile-wallet-adapter-embedded-modal-details-collapsible-header {
    display: flex;
    flex-direction: row;
  	justify-content: space-between;
    margin: 10px auto 10px auto;
    color: #000000;
    font-size: 1.5em;
    font-weight: 600;
    cursor: pointer; /* Show pointer on hover */
    transition: background 0.2s ease; /* Smooth background change */
}
.mobile-wallet-adapter-embedded-modal-details-collapsible-header-icon {
  	transition: rotate 0.3s ease;
}
.mobile-wallet-adapter-embedded-modal-details-collapsible-input {
  	display: none; /* Hide the checkbox */
}
.mobile-wallet-adapter-embedded-modal-details-collapsible-content {
    margin: 0px auto 40px auto;
    max-height: 0px; /* Collapse content */
    overflow: hidden; /* Hide overflow when collapsed */
    transition: max-height 0.3s ease; /* Smooth transition */
}
.mobile-wallet-adapter-embedded-modal-details-collapsible-content li {
    margin: 20px auto;
    color: #000000;
    font-size: 1.25em;
    font-weight: 400;
    text-align: left;
}
/* When checkbox is checked, show content */
.mobile-wallet-adapter-embedded-modal-details-collapsible-header:has(> input:checked) ~ .mobile-wallet-adapter-embedded-modal-details-collapsible-content {
  	max-height: 300px;
}
.mobile-wallet-adapter-embedded-modal-details-collapsible-header:has(> input:checked) > .mobile-wallet-adapter-embedded-modal-details-collapsible-header-icon {
  	rotate: 180deg;
}
.mobile-wallet-adapter-embedded-modal-launch-action {
    display: block;
    width: 100%;
    height: 56px;
    /*margin-top: 40px;*/
    font-size: 1.25em;
    /*line-height: 24px;*/
    /*letter-spacing: -1%;*/
    background: #000000;
    color: #FFFFFF;
    border-radius: 18px;
}
/* Smaller screens */
@media all and (max-width: 600px) {
    .mobile-wallet-adapter-embedded-modal-title {
        font-size: 1.75em;
        margin-right: 12px;
        margin-left: 12px;
    }
    .mobile-wallet-adapter-embedded-modal-subtitle {
        margin-right: 12px;
        margin-left: 12px;
    }
}
`;class eT extends eL{contentStyles=eA;contentHtml=ez;async init(){super.init(),this.#o()}#o(){let e=this.dom?.getElementById("mobile-wallet-adapter-launch-action"),t=async()=>{e?.removeEventListener("click",t);try{await fetch("http://localhost")}catch(e){}this.close()};e?.addEventListener("click",t)}}let ez=`
<div class="mobile-wallet-adapter-embedded-modal-title">Allow connections to your wallet</div>
<div id="mobile-wallet-adapter-local-launch-message" class="mobile-wallet-adapter-embedded-modal-subtitle">
    Tap "Allow" on the next screen
</div>
<svg class="mobile-wallet-adapter-embedded-modal-permission-prompt-mock" xmlns="http://www.w3.org/2000/svg" width="281" height="83" viewBox="0 0 281 83" fill="none">
    <rect width="281" height="83" rx="22" fill="#F0F3F5"/>
    <path d="M254.194 64L252.626 56.657H254.047L254.866 61.452L254.985 62.278H255.02L255.146 61.452L255.993 57.497H257.4L258.254 61.431L258.373 62.278H258.415L258.534 61.431L259.346 56.657H260.718L259.143 64H257.673L256.826 59.961L256.693 59.093H256.651L256.511 59.961L255.664 64H254.194Z" fill="black"/>
    <path d="M248.837 64.231C248.147 64.231 247.54 64.07 247.017 63.748C246.495 63.426 246.086 62.978 245.792 62.404C245.498 61.83 245.351 61.1673 245.351 60.416V60.241C245.351 59.4897 245.498 58.827 245.792 58.253C246.086 57.679 246.495 57.2333 247.017 56.916C247.54 56.594 248.147 56.433 248.837 56.433C249.528 56.433 250.135 56.594 250.657 56.916C251.18 57.2333 251.588 57.679 251.882 58.253C252.176 58.827 252.323 59.4897 252.323 60.241V60.416C252.323 61.1673 252.176 61.83 251.882 62.404C251.588 62.978 251.18 63.426 250.657 63.748C250.135 64.07 249.528 64.231 248.837 64.231ZM248.837 62.824C249.43 62.824 249.897 62.607 250.237 62.173C250.583 61.7343 250.755 61.1417 250.755 60.395V60.262C250.755 59.5107 250.583 58.918 250.237 58.484C249.897 58.05 249.43 57.833 248.837 57.833C248.249 57.833 247.783 58.05 247.437 58.484C247.092 58.918 246.919 59.5107 246.919 60.262V60.395C246.919 61.1417 247.092 61.7343 247.437 62.173C247.783 62.607 248.249 62.824 248.837 62.824Z" fill="black"/>
    <path d="M242.298 64.231C241.467 64.231 240.814 63.993 240.338 63.517C239.866 63.0364 239.631 62.3737 239.631 61.529V53.78H241.178V61.389C241.178 62.3317 241.591 62.803 242.417 62.803C242.65 62.803 242.865 62.7587 243.061 62.67C243.257 62.5814 243.464 62.4367 243.684 62.236L244.538 63.377C244.225 63.6664 243.884 63.881 243.516 64.021C243.152 64.161 242.746 64.231 242.298 64.231ZM237.51 55.061V53.78H240.611V55.061H237.51Z" fill="black"/>
    <path d="M234.463 64.231C233.633 64.231 232.979 63.993 232.503 63.517C232.032 63.0364 231.796 62.3737 231.796 61.529V53.78H233.343V61.389C233.343 62.3317 233.756 62.803 234.582 62.803C234.816 62.803 235.03 62.7587 235.226 62.67C235.422 62.5814 235.63 62.4367 235.849 62.236L236.703 63.377C236.391 63.6664 236.05 63.881 235.681 64.021C235.317 64.161 234.911 64.231 234.463 64.231ZM229.675 55.061V53.78H232.776V55.061H229.675Z" fill="black"/>
    <path d="M221.442 64L224.557 53.976H226.132L229.233 64H227.581L225.642 56.972L225.341 55.761H225.299L225.005 56.972L223.073 64H221.442ZM222.835 61.634L223.255 60.29H227.371L227.805 61.634H222.835Z" fill="black"/>
    <path d="M178.261 64L175.034 60.066V60.024L178.121 56.657H180.011L176.504 60.423V59.632L180.165 64H178.261ZM173.543 64V53.78H175.097V64H173.543Z" fill="#7D9093" fill-opacity="0.5"/>
    <path d="M169.306 64.224C168.588 64.224 167.958 64.0653 167.416 63.748C166.88 63.426 166.462 62.9803 166.163 62.411C165.865 61.837 165.715 61.1673 165.715 60.402V60.248C165.715 59.4873 165.862 58.8223 166.156 58.253C166.45 57.679 166.863 57.2333 167.395 56.916C167.927 56.594 168.546 56.433 169.25 56.433C169.978 56.433 170.59 56.6056 171.084 56.951C171.579 57.2917 171.955 57.777 172.211 58.407L170.874 58.995C170.72 58.6123 170.508 58.323 170.237 58.127C169.967 57.9263 169.633 57.826 169.236 57.826C168.63 57.826 168.149 58.0383 167.794 58.463C167.444 58.883 167.269 59.4616 167.269 60.199V60.465C167.269 61.1837 167.454 61.7577 167.822 62.187C168.196 62.6163 168.69 62.831 169.306 62.831C169.712 62.831 170.06 62.733 170.349 62.537C170.639 62.341 170.877 62.0423 171.063 61.641L172.379 62.285C172.188 62.6957 171.941 63.0457 171.637 63.335C171.334 63.6243 170.986 63.846 170.594 64C170.202 64.1493 169.773 64.224 169.306 64.224Z" fill="#7D9093" fill-opacity="0.5"/>
    <path d="M161.003 64.231C160.312 64.231 159.706 64.07 159.183 63.748C158.66 63.426 158.252 62.978 157.958 62.404C157.664 61.83 157.517 61.1673 157.517 60.416V60.241C157.517 59.4897 157.664 58.827 157.958 58.253C158.252 57.679 158.66 57.2333 159.183 56.916C159.706 56.594 160.312 56.433 161.003 56.433C161.694 56.433 162.3 56.594 162.823 56.916C163.346 57.2333 163.754 57.679 164.048 58.253C164.342 58.827 164.489 59.4897 164.489 60.241V60.416C164.489 61.1673 164.342 61.83 164.048 62.404C163.754 62.978 163.346 63.426 162.823 63.748C162.3 64.07 161.694 64.231 161.003 64.231ZM161.003 62.824C161.596 62.824 162.062 62.607 162.403 62.173C162.748 61.7343 162.921 61.1417 162.921 60.395V60.262C162.921 59.5107 162.748 58.918 162.403 58.484C162.062 58.05 161.596 57.833 161.003 57.833C160.415 57.833 159.948 58.05 159.603 58.484C159.258 58.918 159.085 59.5107 159.085 60.262V60.395C159.085 61.1417 159.258 61.7343 159.603 62.173C159.948 62.607 160.415 62.824 161.003 62.824Z" fill="#7D9093" fill-opacity="0.5"/>
    <path d="M154.463 64.231C153.633 64.231 152.979 63.993 152.503 63.517C152.032 63.0364 151.796 62.3737 151.796 61.529V53.78H153.343V61.389C153.343 62.3317 153.756 62.803 154.582 62.803C154.816 62.803 155.03 62.7587 155.226 62.67C155.422 62.5814 155.63 62.4367 155.849 62.236L156.703 63.377C156.391 63.6664 156.05 63.881 155.681 64.021C155.317 64.161 154.911 64.231 154.463 64.231ZM149.675 55.061V53.78H152.776V55.061H149.675Z" fill="#7D9093" fill-opacity="0.5"/>
    <path d="M142.24 64V53.976H145.544C146.421 53.976 147.112 54.1953 147.616 54.634C148.12 55.0726 148.372 55.6583 148.372 56.391V56.566C148.372 57.0886 148.246 57.5366 147.994 57.91C147.742 58.2833 147.38 58.5586 146.909 58.736V58.792C147.492 58.9226 147.947 59.2003 148.274 59.625C148.605 60.045 148.771 60.5606 148.771 61.172V61.361C148.771 61.893 148.645 62.3573 148.393 62.754C148.145 63.1506 147.795 63.4586 147.343 63.678C146.895 63.8926 146.365 64 145.754 64H142.24ZM143.794 62.656H145.572C146.085 62.656 146.482 62.5253 146.762 62.264C147.042 62.0026 147.182 61.6293 147.182 61.144V60.99C147.182 60.5046 147.037 60.1313 146.748 59.87C146.463 59.604 146.05 59.471 145.509 59.471H143.36V58.183H145.32C145.791 58.183 146.153 58.064 146.405 57.826C146.657 57.588 146.783 57.2496 146.783 56.811V56.685C146.783 56.2416 146.657 55.9033 146.405 55.67C146.157 55.4366 145.796 55.32 145.32 55.32H143.794V62.656Z" fill="#7D9093" fill-opacity="0.5"/>
    <rect x="18" y="17" width="246" height="7" rx="3.5" fill="#7D9093" fill-opacity="0.26"/>
    <rect x="18" y="33" width="82" height="7" rx="3.5" fill="#7D9093" fill-opacity="0.26"/>
</svg>
<div>
    <button data-modal-action id="mobile-wallet-adapter-launch-action" class="mobile-wallet-adapter-embedded-modal-launch-action">
        Continue to Allow
    </button>
</div>
`,eA=`
.mobile-wallet-adapter-embedded-modal-close {
    display: none;
}
.mobile-wallet-adapter-embedded-modal-content {
    text-align: center;
}
.mobile-wallet-adapter-embedded-modal-title {
    margin: 18px 100px auto 100px;
    color: #000000;
    font-size: 2.75em;
    font-weight: 600;
}
.mobile-wallet-adapter-embedded-modal-subtitle {
    margin: 20px 60px 40px 60px;
    color: #7D9093;
    font-size: 1.25em;
    font-weight: 400;
}
.mobile-wallet-adapter-embedded-modal-permission-prompt-mock {
    width: 90%;
    height: auto;
    margin: 0 auto 30px auto;
    display: block;
}
.mobile-wallet-adapter-embedded-modal-launch-action {
    display: block;
    width: 100%;
    height: 56px;
    font-size: 1.25em;
    background: #000000;
    color: #FFFFFF;
    border-radius: 18px;
}
/* Smaller screens */
@media all and (max-width: 600px) {
    .mobile-wallet-adapter-embedded-modal-title {
        font-size: 1.5em;
        margin-right: 12px;
        margin-left: 12px;
    }
    .mobile-wallet-adapter-embedded-modal-subtitle {
        margin-right: 12px;
        margin-left: 12px;
    }
}
`;async function eD(){try{let e=await navigator.permissions.query({name:"loopback-network"});if("granted"===e.state)return;if("denied"===e.state){let e=new eE;throw e.init(),e.open(),new H(P,"Local Network Access permission denied")}if("prompt"===e.state){let t=new eT,n=await new Promise((n,a)=>{t.addEventListener("close",e=>{e&&a(new H(Y,"Wallet connection cancelled by user",{event:e}))}),e.onchange=()=>{e.onchange=null,n(e.state)},t.init(),t.open()});if("granted"!==n)return await eD();{let e=new eC;await new Promise((t,n)=>{e.addEventListener("close",e=>{e&&n(new H(Y,"Wallet connection cancelled by user",{event:e}))}),e.initWithCallback(async()=>{t(!0)}),e.open()});return}}throw new H(P,"Local Network Access permission unknown")}catch(e){if(e instanceof TypeError&&(e.message.includes("loopback-network")||e.message.includes("local-network-access")))return;if(e instanceof H)throw e;throw new H(P,e instanceof Error?e.message:"Local Network Access permission unknown")}}let ek="Mobile Wallet Adapter",eO=[z.R,A.q,T.F,N.t];class e_{#l={};#c="1.0.0";#d=ek;#u="https://solanamobile.com/wallets";#h="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZmlsbC1ydWxlPSJldmVub2RkIiBjbGlwLXJ1bGU9ImV2ZW5vZGQiIGQ9Ik03IDIuNUgxN0MxNy44Mjg0IDIuNSAxOC41IDMuMTcxNTcgMTguNSA0VjIwQzE4LjUgMjAuODI4NCAxNy44Mjg0IDIxLjUgMTcgMjEuNUg3QzYuMTcxNTcgMjEuNSA1LjUgMjAuODI4NCA1LjUgMjBWNEM1LjUgMy4xNzE1NyA2LjE3MTU3IDIuNSA3IDIuNVpNMyA0QzMgMS43OTA4NiA0Ljc5MDg2IDAgNyAwSDE3QzE5LjIwOTEgMCAyMSAxLjc5MDg2IDIxIDRWMjBDMjEgMjIuMjA5MSAxOS4yMDkxIDI0IDE3IDI0SDdDNC43OTA4NiAyNCAzIDIyLjIwOTEgMyAyMFY0Wk0xMSA0LjYxNTM4QzEwLjQ0NzcgNC42MTUzOCAxMCA1LjA2MzEgMTAgNS42MTUzOFY2LjM4NDYyQzEwIDYuOTM2OSAxMC40NDc3IDcuMzg0NjIgMTEgNy4zODQ2MkgxM0MxMy41NTIzIDcuMzg0NjIgMTQgNi45MzY5IDE0IDYuMzg0NjJWNS42MTUzOEMxNCA1LjA2MzEgMTMuNTUyMyA0LjYxNTM4IDEzIDQuNjE1MzhIMTFaIiBmaWxsPSIjRENCOEZGIi8+Cjwvc3ZnPgo=";#w;#m;#p;#g=!1;#f=0;#y=[];#M;#b;#L;get version(){return this.#c}get name(){return this.#d}get url(){return this.#u}get icon(){return this.#h}get chains(){return this.#y}get features(){return{[k.u]:{version:"1.0.0",connect:this.#j},[O.w]:{version:"1.0.0",disconnect:this.#v},[D.j]:{version:"1.0.0",on:this.#C},[T.F]:{version:"1.0.0",signMessage:this.#I},[N.t]:{version:"1.0.0",signIn:this.#S},...this.#b}}get accounts(){return this.#m?.accounts??[]}constructor(e){this.#p=e.authorizationCache,this.#w=e.appIdentity,this.#y=e.chains,this.#M=e.chainSelector,this.#L=e.onWalletNotFound,this.#b={[z.R]:{version:"1.0.0",supportedTransactionVersions:["legacy",0],signAndSendTransaction:this.#E},[A.q]:{version:"1.0.0",supportedTransactionVersions:["legacy",0],signTransaction:this.#x}}}get connected(){return!!this.#m}get isAuthorized(){return!!this.#m}get currentAuthorization(){return this.#m}get cachedAuthorizationResult(){return this.#p.get()}#C=(e,t)=>(this.#l[e]?.push(t)||(this.#l[e]=[t]),()=>this.#N(e,t));#T(e,...t){this.#l[e]?.forEach(e=>e.apply(null,t))}#N(e,t){this.#l[e]=this.#l[e]?.filter(e=>t!==e)}#j=async({silent:e}={})=>{if(this.#g||this.connected)return{accounts:this.accounts};this.#g=!0;try{if(e){let e=await this.#p.get();if(!e)return{accounts:this.accounts};await this.#z(e.capabilities),await this.#A(e)}else await this.#D()}catch(e){throw Error(e instanceof Error&&e.message||"Unknown error")}finally{this.#g=!1}return{accounts:this.accounts}};#D=async e=>{try{let t=await this.#p.get();if(t)return this.#A(t),t;let n=await this.#M.select(this.#y);return await this.#k(async t=>{let[a,i]=await Promise.all([t.getCapabilities(),t.authorize({chain:n,identity:this.#w,sign_in_payload:e})]),r=this.#O(i.accounts),s={...i,accounts:r,chain:n,capabilities:a};return Promise.all([this.#z(a),this.#p.set(s),this.#A(s)]),s})}catch(e){throw Error(e instanceof Error&&e.message||"Unknown error")}};#A=async e=>{let t=null==this.#m||this.#m?.accounts.length!==e.accounts.length||this.#m.accounts.some((t,n)=>t.address!==e.accounts[n].address);this.#m=e,t&&this.#T("change",{accounts:this.accounts})};#z=async e=>{let t=e.features.includes("solana:signTransactions"),n=e.supports_sign_and_send_transactions,a=z.R in this.features!==n||A.q in this.features!==t;this.#b={...(n||!n&&!t)&&{[z.R]:{version:"1.0.0",supportedTransactionVersions:["legacy",0],signAndSendTransaction:this.#E}},...t&&{[A.q]:{version:"1.0.0",supportedTransactionVersions:["legacy",0],signTransaction:this.#x}}},a&&this.#T("change",{features:this.features})};#_=async(e,t,n)=>{try{let[a,i]=await Promise.all([this.#m?.capabilities??await e.getCapabilities(),e.authorize({auth_token:t,identity:this.#w,chain:n})]),r=this.#O(i.accounts),s={...i,accounts:r,chain:n,capabilities:a};Promise.all([this.#p.set(s),this.#A(s)])}catch(e){throw this.#v(),Error(e instanceof Error&&e.message||"Unknown error")}};#v=async()=>{this.#p.clear(),this.#g=!1,this.#f++,this.#m=void 0,this.#T("change",{accounts:this.accounts})};#k=async e=>{let t=this.#m?.wallet_uri_base,n=t?{baseUri:t}:void 0,a=this.#f,i=new ef;try{let t,a=await Promise.race([eD().then(async()=>{i.init();let{wallet:t,close:a}=await eh(n);i.addEventListener("close",e=>{e&&a()}),i.open();let r=await e(await t);return i.close(),a(),r}),new Promise((e,n)=>{t=setTimeout(()=>{n(new H(Y,"Wallet connection timed out",{event:void 0}))},3e4)})]);return clearTimeout(t),a}catch(e){throw i.close(),this.#f!==a&&await new Promise(()=>{}),e instanceof Error&&"SolanaMobileWalletAdapterError"===e.name&&"ERROR_WALLET_NOT_FOUND"===e.code&&await this.#L(this),e}};#U=()=>{if(!this.#m)throw Error("Wallet not connected");return{authToken:this.#m.auth_token,chain:this.#m.chain}};#O=e=>e.map(e=>{let t=ev(e.address);return{address:ew.A.encode(t),publicKey:t,label:e.label,icon:e.icon,chains:e.chains??this.#y,features:e.features??eO}});#R=async e=>{let{authToken:t,chain:n}=this.#U();try{let a=e.map(e=>ej(e));return await this.#k(async e=>(await this.#_(e,t,n),(await e.signTransactions({payloads:a})).signed_payloads.map(ev)))}catch(e){throw Error(e instanceof Error&&e.message||"Unknown error")}};#W=async(e,t)=>{let{authToken:n,chain:a}=this.#U();try{return await this.#k(async i=>{let[r,s]=await Promise.all([i.getCapabilities(),this.#_(i,n,a)]);if(r.supports_sign_and_send_transactions){let n=ej(e);return(await i.signAndSendTransactions({...t,payloads:[n]})).signatures.map(ev)[0]}throw Error("connected wallet does not support signAndSendTransaction")})}catch(e){throw Error(e instanceof Error&&e.message||"Unknown error")}};#E=async(...e)=>{let t=[];for(let n of e){let e=await this.#W(n.transaction,n.options);t.push({signature:e})}return t};#x=async(...e)=>(await this.#R(e.map(({transaction:e})=>e))).map(e=>({signedTransaction:e}));#I=async(...e)=>{let{authToken:t,chain:n}=this.#U(),a=e.map(({account:e})=>ej(new Uint8Array(e.publicKey))),i=e.map(({message:e})=>ej(e));try{return await this.#k(async e=>(await this.#_(e,t,n),(await e.signMessages({addresses:a,payloads:i})).signed_payloads.map(ev).map(e=>({signedMessage:e,signature:e.slice(-64)}))))}catch(e){throw Error(e instanceof Error&&e.message||"Unknown error")}};#S=async(...e)=>{let t=[];if(!(e.length>1))return[await this.#P(e[0])];for(let n of e)t.push(await this.#P(n));return t};#P=async e=>{this.#g=!0;try{let t=await this.#D({...e,domain:e?.domain??window.location.host});if(!t.sign_in_result)throw Error("Sign in failed, no sign in result returned by wallet");let n=t.sign_in_result.address,a=t.accounts.find(e=>e.address==n);return{account:{...a??{address:ew.A.encode(ev(n))},publicKey:ev(n),chains:a?.chains??this.#y,features:a?.features??t.capabilities.features},signedMessage:ev(t.sign_in_result.signed_message),signature:ev(t.sign_in_result.signature)}}catch(e){throw Error(e instanceof Error&&e.message||"Unknown error")}finally{this.#g=!1}}}class eU extends eL{contentStyles=eW;contentHtml=eR;initWithError(e){super.init(),this.populateError(e)}populateError(e){let t=this.dom?.getElementById("mobile-wallet-adapter-error-message"),n=this.dom?.getElementById("mobile-wallet-adapter-error-action");if(t){if("SolanaMobileWalletAdapterError"===e.name)switch(e.code){case"ERROR_WALLET_NOT_FOUND":t.innerHTML="To use mobile wallet adapter, you must have a compatible mobile wallet application installed on your device.",n&&n.addEventListener("click",()=>{window.location.href="https://solanamobile.com/wallets"});return;case"ERROR_BROWSER_NOT_SUPPORTED":t.innerHTML="This browser appears to be incompatible with mobile wallet adapter. Open this page in a compatible mobile browser app and try again.",n&&(n.style.display="none");return}t.innerHTML=`An unexpected error occurred: ${e.message}`}else console.log("Failed to locate error dialog element")}}let eR=`
<svg class="mobile-wallet-adapter-embedded-modal-error-icon" xmlns="http://www.w3.org/2000/svg" height="50px" viewBox="0 -960 960 960" width="50px" fill="#000000"><path d="M 280,-80 Q 197,-80 138.5,-138.5 80,-197 80,-280 80,-363 138.5,-421.5 197,-480 280,-480 q 83,0 141.5,58.5 58.5,58.5 58.5,141.5 0,83 -58.5,141.5 Q 363,-80 280,-80 Z M 824,-120 568,-376 Q 556,-389 542.5,-402.5 529,-416 516,-428 q 38,-24 61,-64 23,-40 23,-88 0,-75 -52.5,-127.5 Q 495,-760 420,-760 345,-760 292.5,-707.5 240,-655 240,-580 q 0,6 0.5,11.5 0.5,5.5 1.5,11.5 -18,2 -39.5,8 -21.5,6 -38.5,14 -2,-11 -3,-22 -1,-11 -1,-23 0,-109 75.5,-184.5 Q 311,-840 420,-840 q 109,0 184.5,75.5 75.5,75.5 75.5,184.5 0,43 -13.5,81.5 Q 653,-460 629,-428 l 251,252 z m -615,-61 71,-71 70,71 29,-28 -71,-71 71,-71 -28,-28 -71,71 -71,-71 -28,28 71,71 -71,71 z"/></svg>
<div class="mobile-wallet-adapter-embedded-modal-title">We can't find a wallet.</div>
<div id="mobile-wallet-adapter-error-message" class="mobile-wallet-adapter-embedded-modal-subtitle"></div>
<div>
    <button data-error-action id="mobile-wallet-adapter-error-action" class="mobile-wallet-adapter-embedded-modal-error-action">
        Find a wallet
    </button>
</div>
`,eW=`
.mobile-wallet-adapter-embedded-modal-content {
    text-align: center;
}

.mobile-wallet-adapter-embedded-modal-error-icon {
    margin-top: 24px;
}

.mobile-wallet-adapter-embedded-modal-title {
    margin: 18px 100px auto 100px;
    color: #000000;
    font-size: 2.75em;
    font-weight: 600;
}

.mobile-wallet-adapter-embedded-modal-subtitle {
    margin: 30px 60px 40px 60px;
    color: #000000;
    font-size: 1.25em;
    font-weight: 400;
}

.mobile-wallet-adapter-embedded-modal-error-action {
    display: block;
    width: 100%;
    height: 56px;
    /*margin-top: 40px;*/
    font-size: 1.25em;
    /*line-height: 24px;*/
    /*letter-spacing: -1%;*/
    background: #000000;
    color: #FFFFFF;
    border-radius: 18px;
}

/* Smaller screens */
@media all and (max-width: 600px) {
    .mobile-wallet-adapter-embedded-modal-title {
        font-size: 1.5em;
        margin-right: 12px;
        margin-left: 12px;
    }
    .mobile-wallet-adapter-embedded-modal-subtitle {
        margin-right: 12px;
        margin-left: 12px;
    }
}
`;async function eP(){if("u">typeof window){let e=window.navigator.userAgent.toLowerCase(),t=new eU;e.includes("wv")?t.initWithError({name:"SolanaMobileWalletAdapterError",code:"ERROR_BROWSER_NOT_SUPPORTED",message:""}):t.initWithError({name:"SolanaMobileWalletAdapterError",code:"ERROR_WALLET_NOT_FOUND",message:""}),t.open()}}let eY="SolanaMobileWalletAdapterDefaultAuthorizationCache";function eH(e){return window.btoa(String.fromCharCode.call(null,...e))}function eQ(e){switch(e){case"mainnet-beta":return"solana:mainnet";case"testnet":return"solana:testnet";case"devnet":return"solana:devnet";default:return e}}class eZ extends I.Xl{supportedTransactionVersions=new Set(["legacy",0]);name;icon;url;#Y;#g=!1;#H="u">typeof window&&window.isSecureContext&&"u">typeof document&&/android/i.test(navigator.userAgent)?S.Ok.Loadable:S.Ok.Unsupported;#Q;#Z;#F;#V=async e=>{if(e.accounts&&e.accounts.length>0){this.#B();let t=await this.#Q(e.accounts);t!==this.#Z&&(this.#Z=t,this.#F=void 0,this.emit("connect",this.publicKey))}};constructor(e,t){super(),this.#Q=async e=>{let n=await t.addressSelector.select(e.map(({publicKey:e})=>eH(new Uint8Array(e))));return e.find(({publicKey:e})=>eH(new Uint8Array(e))===n)??e[0]},this.#Y=e,this.#Y.features[D.j].on("change",this.#V),this.name=this.#Y.name,this.icon=this.#Y.icon,this.url=this.#Y.url}get publicKey(){if(!this.#F&&this.#Z)try{this.#F=new x.PublicKey(this.#Z.publicKey)}catch(e){throw new E.Kd(e instanceof Error&&e?.message||"Unknown error",e)}return this.#F??null}get connected(){return this.#Y.connected}get connecting(){return this.#g}get readyState(){return this.#H}async autoConnect_DO_NOT_USE_OR_YOU_WILL_BE_FIRED(){return await this.autoConnect()}async autoConnect(){this.#j(!0)}async connect(){this.#j()}async #j(e=!1){if(!this.connecting&&!this.connected)return await this.#G(async()=>{if(this.#H!==S.Ok.Installed&&this.#H!==S.Ok.Loadable)throw new E.AE;this.#g=!0;try{await this.#Y.features[k.u].connect({silent:e})}catch(e){throw new E.Y6(e instanceof Error&&e.message||"Unknown error",e)}finally{this.#g=!1}})}async performAuthorization(e){try{let t=await this.#Y.cachedAuthorizationResult;if(t)return await this.#Y.features[k.u].connect({silent:!0}),t;return e?await this.#Y.features[N.t].signIn(e):await this.#Y.features[k.u].connect(),await await this.#Y.cachedAuthorizationResult}catch(e){throw new E.Y6(e instanceof Error&&e.message||"Unknown error",e)}}async disconnect(){return await this.#G(async()=>{this.#g=!1,this.#F=void 0,this.#Z=void 0,await this.#Y.features[O.w].disconnect(),this.emit("disconnect")})}async signIn(e){return this.#G(async()=>{if(this.#H!==S.Ok.Installed&&this.#H!==S.Ok.Loadable)throw new E.AE;this.#g=!0;try{let t=await this.#Y.features[N.t].signIn({...e,domain:e?.domain??window.location.host});if(t.length>0)return t[0];throw Error("Sign in failed, no sign in result returned by wallet")}catch(e){throw new E.Y6(e instanceof Error&&e.message||"Unknown error",e)}finally{this.#g=!1}})}async signMessage(e){return await this.#G(async()=>{let t=this.#U();try{return(await this.#Y.features[T.F].signMessage({account:t,message:e}))[0].signature}catch(e){throw new E.K3(e?.message,e)}})}async sendTransaction(e,t,n){return await this.#G(async()=>{let a=this.#U();try{if(z.R in this.#Y.features){let t=eQ(this.#Y.currentAuthorization.chain),[i]=(await this.#Y.features[z.R].signAndSendTransaction({account:a,transaction:e.serialize(),chain:t,options:n?{skipPreflight:n.skipPreflight,maxRetries:n.maxRetries}:void 0})).map(e=>eH(e.signature));return i}{let[a]=await this.#R([e]);if("version"in a)return await t.sendTransaction(a);{let e=a.serialize();return await t.sendRawTransaction(e,{...n,preflightCommitment:function(){let e,a;switch(t.commitment){case"confirmed":case"finalized":case"processed":e=t.commitment;break;default:e="finalized"}switch(n?.preflightCommitment){case"confirmed":case"finalized":case"processed":a=n.preflightCommitment;break;case void 0:a=e;break;default:a="finalized"}let i="finalized"===a?2:+("confirmed"===a),r="finalized"===e?2:+("confirmed"===e);return i<r?a:e}()})}}}catch(e){throw new E.UF(e?.message,e)}})}async signTransaction(e){return await this.#G(async()=>{let[t]=await this.#R([e]);return t})}async signAllTransactions(e){return await this.#G(async()=>await this.#R(e))}#B(){this.#H!==S.Ok.Installed&&this.emit("readyStateChange",this.#H=S.Ok.Installed)}#U(){if(!this.#Y.isAuthorized||!this.#Z)throw new E.kW;return this.#Z}async #R(e){let t=this.#U();try{if(A.q in this.#Y.features)return this.#Y.features[A.q].signTransaction(...e.map(e=>({account:t,transaction:e.serialize()}))).then(e=>e.map(e=>{let t=e.signedTransaction,n=t[0],a=x.VersionedMessage.deserializeMessageVersion(t.slice(64*n+1,t.length));return"legacy"===a?x.Transaction.from(t):x.VersionedTransaction.deserialize(t)}));throw Error("Connected wallet does not support signing transactions")}catch(e){throw new E.z4(e?.message,e)}}async #G(e){try{return await e()}catch(e){throw this.emit("error",e),e}}}class eF extends eZ{constructor(e){const t=eQ(e.chain??e.cluster);super(new e_({appIdentity:e.appIdentity,authorizationCache:{set:e.authorizationResultCache.set,get:async()=>await e.authorizationResultCache.get(),clear:e.authorizationResultCache.clear},chains:[t],chainSelector:{select:async e=>1===e.length?e[0]:e.includes(em.CE)?em.CE:e[0]},onWalletNotFound:async()=>{e.onWalletNotFound(this)}}),{addressSelector:e.addressSelector,chain:t})}}class eV extends eF{}async function eB(e){return eP()}let eG=function(e){return k.u in e.features&&D.j in e.features&&(z.R in e.features||A.q in e.features)};var eK=n(39541),eq=n(12074),eJ=n(29126),e$=n(11227),eX=n(57973),e1=function(e,t,n,a){if("a"===n&&!a)throw TypeError("Private accessor was defined without a getter");if("function"==typeof t?e!==t||!a:!t.has(e))throw TypeError("Cannot read private member from an object whose class did not declare it");return"m"===n?a:"a"===n?a.call(e):a?a.value:t.get(e)},e0=function(e,t,n,a,i){if("m"===a)throw TypeError("Private method is not writable");if("a"===a&&!i)throw TypeError("Private accessor was defined without a setter");if("function"==typeof t?e!==t||!i:!t.has(e))throw TypeError("Cannot write private member to an object whose class did not declare it");return"a"===a?i.call(e,n):i?i.value=n:t.set(e,n),n};class e2 extends S.Ce{get name(){return e1(this,w,"f").name}get url(){return"https://github.com/solana-labs/wallet-standard"}get icon(){return e1(this,w,"f").icon}get readyState(){return e1(this,m,"f")}get publicKey(){return e1(this,l,"f")}get connecting(){return e1(this,c,"f")}get supportedTransactionVersions(){return e1(this,h,"f")}get wallet(){return e1(this,w,"f")}get standard(){return!0}constructor({wallet:e}){super(),s.add(this),o.set(this,void 0),l.set(this,void 0),c.set(this,void 0),d.set(this,void 0),u.set(this,void 0),h.set(this,void 0),w.set(this,void 0),m.set(this,"u"<typeof window||"u"<typeof document?S.Ok.Unsupported:S.Ok.Installed),M.set(this,e=>{if("accounts"in e){let e=e1(this,w,"f").accounts[0];e1(this,o,"f")&&!e1(this,d,"f")&&e!==e1(this,o,"f")&&(e?e1(this,s,"m",g).call(this,e):(this.emit("error",new E.PQ),e1(this,s,"m",f).call(this)))}"features"in e&&e1(this,s,"m",y).call(this)}),e0(this,w,e,"f"),e0(this,o,null,"f"),e0(this,l,null,"f"),e0(this,c,!1,"f"),e0(this,d,!1,"f"),e0(this,u,e1(this,w,"f").features[D.j].on("change",e1(this,M,"f")),"f"),e1(this,s,"m",y).call(this)}destroy(){e0(this,o,null,"f"),e0(this,l,null,"f"),e0(this,c,!1,"f"),e0(this,d,!1,"f");let e=e1(this,u,"f");e&&(e0(this,u,null,"f"),e())}async autoConnect(){return e1(this,s,"m",p).call(this,{silent:!0})}async connect(){return e1(this,s,"m",p).call(this)}async disconnect(){if(O.w in e1(this,w,"f").features)try{e0(this,d,!0,"f"),await e1(this,w,"f").features[O.w].disconnect()}catch(e){this.emit("error",new E.Y8(e?.message,e))}finally{e0(this,d,!1,"f")}e1(this,s,"m",f).call(this)}async sendTransaction(e,t,n={}){try{let a,i=e1(this,o,"f");if(!i)throw new E.kW;if(z.R in e1(this,w,"f").features)if(i.features.includes(z.R))a=z.R;else if(A.q in e1(this,w,"f").features&&i.features.includes(A.q))a=A.q;else throw new E.fk;else if(A.q in e1(this,w,"f").features){if(!i.features.includes(A.q))throw new E.fk;a=A.q}else throw new E.Ez;let r=(0,eq.GZ)(t.rpcEndpoint);if(!i.chains.includes(r))throw new E.UF;try{let s,{signers:o,...l}=n;if((0,eK.Y)(e)?(o?.length&&e.sign(o),s=e.serialize()):(e=await this.prepareTransaction(e,t,l),o?.length&&e.partialSign(...o),s=new Uint8Array(e.serialize({requireAllSignatures:!1,verifySignatures:!1}))),a===z.R){let[e]=await e1(this,w,"f").features[z.R].signAndSendTransaction({account:i,chain:r,transaction:s,options:{preflightCommitment:(0,eJ.i)(l.preflightCommitment||t.commitment),skipPreflight:l.skipPreflight,maxRetries:l.maxRetries,minContextSlot:l.minContextSlot}});return eX.encode(e.signature)}{let[e]=await e1(this,w,"f").features[A.q].signTransaction({account:i,chain:r,transaction:s,options:{preflightCommitment:(0,eJ.i)(l.preflightCommitment||t.commitment),minContextSlot:l.minContextSlot}});return await t.sendRawTransaction(e.signedTransaction,{...l,preflightCommitment:(0,eJ.i)(l.preflightCommitment||t.commitment)})}}catch(e){if(e instanceof E.m7)throw e;throw new E.UF(e?.message,e)}}catch(e){throw this.emit("error",e),e}}}o=new WeakMap,l=new WeakMap,c=new WeakMap,d=new WeakMap,u=new WeakMap,h=new WeakMap,w=new WeakMap,m=new WeakMap,M=new WeakMap,s=new WeakSet,p=async function(e){try{if(this.connected||this.connecting)return;if(e1(this,m,"f")!==S.Ok.Installed)throw new E.AE;if(e0(this,c,!0,"f"),!e1(this,w,"f").accounts.length)try{await e1(this,w,"f").features[k.u].connect(e)}catch(e){throw new E.Y6(e?.message,e)}let t=e1(this,w,"f").accounts[0];if(!t)throw new E.fk;e1(this,s,"m",g).call(this,t)}catch(e){throw this.emit("error",e),e}finally{e0(this,c,!1,"f")}},g=function(e){let t;try{t=new x.PublicKey(e.address)}catch(e){throw new E.Kd(e?.message,e)}e0(this,o,e,"f"),e0(this,l,t,"f"),e1(this,s,"m",y).call(this),this.emit("connect",t)},f=function(){e0(this,o,null,"f"),e0(this,l,null,"f"),e1(this,s,"m",y).call(this),this.emit("disconnect")},y=function(){let e=z.R in e1(this,w,"f").features?e1(this,w,"f").features[z.R].supportedTransactionVersions:e1(this,w,"f").features[A.q].supportedTransactionVersions;e0(this,h,(0,e$.r1)(e,["legacy"])?null:new Set(e),"f"),A.q in e1(this,w,"f").features&&e1(this,o,"f")?.features.includes(A.q)?(this.signTransaction=e1(this,s,"m",b),this.signAllTransactions=e1(this,s,"m",L)):(delete this.signTransaction,delete this.signAllTransactions),T.F in e1(this,w,"f").features&&e1(this,o,"f")?.features.includes(T.F)?this.signMessage=e1(this,s,"m",j):delete this.signMessage,N.t in e1(this,w,"f").features?this.signIn=e1(this,s,"m",v):delete this.signIn},b=async function(e){try{let t=e1(this,o,"f");if(!t)throw new E.kW;if(!(A.q in e1(this,w,"f").features))throw new E.Ez;if(!t.features.includes(A.q))throw new E.fk;try{let n=(await e1(this,w,"f").features[A.q].signTransaction({account:t,transaction:(0,eK.Y)(e)?e.serialize():new Uint8Array(e.serialize({requireAllSignatures:!1,verifySignatures:!1}))}))[0].signedTransaction;return(0,eK.Y)(e)?x.VersionedTransaction.deserialize(n):x.Transaction.from(n)}catch(e){if(e instanceof E.m7)throw e;throw new E.z4(e?.message,e)}}catch(e){throw this.emit("error",e),e}},L=async function(e){try{let t=e1(this,o,"f");if(!t)throw new E.kW;if(!(A.q in e1(this,w,"f").features))throw new E.Ez;if(!t.features.includes(A.q))throw new E.fk;try{let n=await e1(this,w,"f").features[A.q].signTransaction(...e.map(e=>({account:t,transaction:(0,eK.Y)(e)?e.serialize():new Uint8Array(e.serialize({requireAllSignatures:!1,verifySignatures:!1}))})));return e.map((e,t)=>{let a=n[t].signedTransaction;return(0,eK.Y)(e)?x.VersionedTransaction.deserialize(a):x.Transaction.from(a)})}catch(e){throw new E.z4(e?.message,e)}}catch(e){throw this.emit("error",e),e}},j=async function(e){try{let t=e1(this,o,"f");if(!t)throw new E.kW;if(!(T.F in e1(this,w,"f").features))throw new E.Ez;if(!t.features.includes(T.F))throw new E.fk;try{return(await e1(this,w,"f").features[T.F].signMessage({account:t,message:e}))[0].signature}catch(e){throw new E.K3(e?.message,e)}}catch(e){throw this.emit("error",e),e}},v=async function(e={}){try{let t;if(!(N.t in e1(this,w,"f").features))throw new E.Ez;try{[t]=await e1(this,w,"f").features[N.t].signIn(e)}catch(e){throw new E.o7(e?.message,e)}if(!t)throw new E.o7;return e1(this,s,"m",g).call(this,t.account),t}catch(e){throw this.emit("error",e),e}};var e4=n(84173),e6=n(31431);function e5(e){let t=(0,e6.useRef)(void 0);return void 0===t.current&&(t.current={value:e()}),t.current.value}function e3(e){return e.filter(eG).map(e=>new e2({wallet:e}))}(r=C||(C={}))[r.DESKTOP_WEB=0]="DESKTOP_WEB",r[r.MOBILE_WEB=1]="MOBILE_WEB";var e8=n(54352);class e9 extends E.m7{constructor(){super(...arguments),this.name="WalletNotSelectedError"}}var e7=n(34865);function te({children:e,wallets:t,adapter:n,isUnloadingRef:a,onAutoConnectRequest:i,onConnectError:r,onError:s,onSelectWallet:o}){let l=(0,e6.useRef)(!1),[c,d]=(0,e6.useState)(!1),u=(0,e6.useRef)(!1),[h,w]=(0,e6.useState)(!1),[m,p]=(0,e6.useState)(()=>n?.publicKey??null),[g,f]=(0,e6.useState)(()=>n?.connected??!1),y=(0,e6.useRef)(s);(0,e6.useEffect)(()=>(y.current=s,()=>{y.current=void 0}),[s]);let M=(0,e6.useRef)((e,t)=>(!a.current&&(y.current?y.current(e,t):(console.error(e,t),e instanceof E.AE&&"u">typeof window&&t&&window.open(t.url,"_blank"))),e)),[b,L]=(0,e6.useState)(()=>t.map(e=>({adapter:e,readyState:e.readyState})).filter(({readyState:e})=>e!==S.Ok.Unsupported));(0,e6.useEffect)(()=>{function e(e){L(t=>{let n=t.findIndex(({adapter:e})=>e===this);if(-1===n)return t;let{adapter:a}=t[n];return[...t.slice(0,n),{adapter:a,readyState:e},...t.slice(n+1)].filter(({readyState:e})=>e!==S.Ok.Unsupported)})}return L(e=>t.map((t,n)=>{let a=e[n];return a&&a.adapter===t&&a.readyState===t.readyState?a:{adapter:t,readyState:t.readyState}}).filter(({readyState:e})=>e!==S.Ok.Unsupported)),t.forEach(t=>t.on("readyStateChange",e,t)),()=>{t.forEach(t=>t.off("readyStateChange",e,t))}},[n,t]);let j=(0,e6.useMemo)(()=>b.find(e=>e.adapter===n)??null,[n,b]);(0,e6.useEffect)(()=>{if(!n)return;let e=e=>{p(e),l.current=!1,d(!1),f(!0),u.current=!1,w(!1)},t=()=>{a.current||(p(null),l.current=!1,d(!1),f(!1),u.current=!1,w(!1))},i=e=>{M.current(e,n)};return n.on("connect",e),n.on("disconnect",t),n.on("error",i),()=>{n.off("connect",e),n.off("disconnect",t),n.off("error",i),t()}},[n,a]);let v=(0,e6.useRef)(!1);(0,e6.useEffect)(()=>()=>{v.current=!1},[n]),(0,e6.useEffect)(()=>{v.current||l.current||g||!i||j?.readyState!==S.Ok.Installed&&j?.readyState!==S.Ok.Loadable||(l.current=!0,d(!0),v.current=!0,async function(){try{await i()}catch{r()}finally{d(!1),l.current=!1}}())},[g,i,r,j]);let C=(0,e6.useCallback)(async(e,t,a)=>{if(!n)throw M.current(new e9);if(!g)throw M.current(new E.kW,n);return await n.sendTransaction(e,t,a)},[n,g]),I=(0,e6.useMemo)(()=>n&&"signTransaction"in n?async e=>{if(!g)throw M.current(new E.kW,n);return await n.signTransaction(e)}:void 0,[n,g]),x=(0,e6.useMemo)(()=>n&&"signAllTransactions"in n?async e=>{if(!g)throw M.current(new E.kW,n);return await n.signAllTransactions(e)}:void 0,[n,g]),N=(0,e6.useMemo)(()=>n&&"signMessage"in n?async e=>{if(!g)throw M.current(new E.kW,n);return await n.signMessage(e)}:void 0,[n,g]),T=(0,e6.useMemo)(()=>n&&"signIn"in n?async e=>await n.signIn(e):void 0,[n]),z=(0,e6.useCallback)(async()=>{if(l.current||u.current||j?.adapter.connected)return;if(!j)throw M.current(new e9);let{adapter:e,readyState:t}=j;if(t!==S.Ok.Installed&&t!==S.Ok.Loadable)throw M.current(new E.AE,e);l.current=!0,d(!0);try{await e.connect()}catch(e){throw r(),e}finally{d(!1),l.current=!1}},[r,j]),A=(0,e6.useCallback)(async()=>{if(!u.current&&n){u.current=!0,w(!0);try{await n.disconnect()}finally{w(!1),u.current=!1}}},[n]);return e6.createElement(e7.b.Provider,{value:{autoConnect:!!i,wallets:b,wallet:j,publicKey:m,connected:g,connecting:c,disconnecting:h,select:o,connect:z,disconnect:A,sendTransaction:C,signTransaction:I,signAllTransactions:x,signMessage:N,signIn:T}},e)}function tt(e){return function({adapters:e,userAgentString:t}){return e.some(e=>e.name!==ek&&e.readyState===S.Ok.Installed)?C.DESKTOP_WEB:t&&/android/i.test(t)&&!/(WebView|Version\/.+(Chrome)\/(\d+)\.(\d+)\.(\d+)\.(\d+)|; wv\).+(Chrome)\/(\d+)\.(\d+)\.(\d+)\.(\d+))/i.test(t)?C.MOBILE_WEB:C.DESKTOP_WEB}({adapters:e,userAgentString:(void 0===i&&(i=globalThis.navigator?.userAgent??null),i)})===C.MOBILE_WEB}function tn({children:e,wallets:t,autoConnect:n,localStorageKey:a="walletName",onError:i}){let r,s,o,{connection:l}=(0,e8.w)(),c=function(e){var t;let n,a=e5(()=>new Set),{get:i,on:r}=e5(()=>(0,e4.N)()),[s,o]=(0,e6.useState)(()=>e3(i()));(0,e6.useEffect)(()=>{let e=[r("register",(...e)=>o(t=>[...t,...e3(e)])),r("unregister",(...e)=>o(t=>t.filter(t=>e.some(e=>e===t.wallet))))];return()=>e.forEach(e=>e())},[r]);let l=(t=s,n=(0,e6.useRef)(void 0),(0,e6.useEffect)(()=>{n.current=t}),n.current);return(0,e6.useEffect)(()=>{if(!l)return;let e=new Set(s);new Set(l.filter(t=>!e.has(t))).forEach(e=>e.destroy())},[l,s]),(0,e6.useEffect)(()=>()=>s.forEach(e=>e.destroy()),[]),(0,e6.useMemo)(()=>[...s,...e.filter(({name:e})=>!s.some(t=>t.name===e)||(a.has(e)||(a.add(e),console.warn(`${e} was registered as a Standard Wallet. The Wallet Adapter for ${e} can be removed from your app.`)),!1))],[s,e,a])}(t),d=(0,e6.useMemo)(()=>{var e;if(!tt(c))return null;let t=c.find(e=>e.name===ek);return t?t:new eV({addressSelector:{select:async e=>e[0]},appIdentity:{uri:function(){let e=globalThis.location;if(e)return`${e.protocol}//${e.host}`}()},authorizationResultCache:function(){let e;try{e=window.localStorage}catch{}return{async clear(){if(e)try{e.removeItem(eY)}catch{}},async get(){if(e)try{let t=JSON.parse(e.getItem(eY));if(!t||!t.accounts)return t||void 0;{let e=t.accounts.map(e=>({...e,publicKey:"publicKey"in e?new Uint8Array(Object.values(e.publicKey)):ew.A.decode(e.address)}));return{...t,accounts:e}}}catch{}},async set(t){if(e)try{e.setItem(eY,JSON.stringify(t))}catch{}}}}(),cluster:(e=l?.rpcEndpoint)?/devnet/i.test(e)?"devnet":/testnet/i.test(e)?"testnet":"mainnet-beta":"mainnet-beta",onWalletNotFound:eB})},[c,l?.rpcEndpoint]),u=(0,e6.useMemo)(()=>null==d||-1!==c.indexOf(d)?c:[d,...c],[c,d]),[h,w]=(s=(r=(0,e6.useState)(()=>{try{let e=localStorage.getItem(a);if(e)return JSON.parse(e)}catch(e){"u">typeof window&&console.error(e)}return null}))[0],o=(0,e6.useRef)(!0),(0,e6.useEffect)(()=>{if(o.current){o.current=!1;return}try{null===s?localStorage.removeItem(a):localStorage.setItem(a,JSON.stringify(s))}catch(e){"u">typeof window&&console.error(e)}},[s,a]),r),m=(0,e6.useMemo)(()=>u.find(e=>e.name===h)??null,[u,h]),p=(0,e6.useCallback)(e=>{h!==e&&(m&&m.name!==ek&&m.disconnect(),w(e))},[m,w,h]);(0,e6.useEffect)(()=>{if(m)return m.on("disconnect",e),()=>{m.off("disconnect",e)};function e(){y.current||w(null)}},[m,c,w,h]);let g=(0,e6.useRef)(!1),f=(0,e6.useMemo)(()=>{if(n&&m)return async()=>{(!0===n||await n(m))&&(g.current?await m.connect():await m.autoConnect())}},[n,m]),y=(0,e6.useRef)(!1);(0,e6.useEffect)(()=>{if(h===ek&&tt(c)){y.current=!1;return}function e(){y.current=!0}return window.addEventListener("beforeunload",e),()=>{window.removeEventListener("beforeunload",e)}},[c,h]);let M=(0,e6.useCallback)(()=>{m&&p(null)},[m,p]),b=(0,e6.useCallback)(e=>{g.current=!0,p(e)},[p]);return e6.createElement(te,{wallets:u,adapter:m,isUnloadingRef:y,onAutoConnectRequest:f,onConnectError:M,onError:i,onSelectWallet:b},e)}},11728:(e,t,n)=>{"use strict";n.d(t,{default:()=>i.a});var a=n(59353),i=n.n(a)},29449:(e,t,n)=>{"use strict";n.d(t,{d:()=>R});var a,i,r,s,o,l,c,d,u,h,w,m,p,g,f,y=n(71021),M=n(79366),b=n(25948),L=n(39541),j=n(1650),v=function(e,t,n,a){if("a"===n&&!a)throw TypeError("Private accessor was defined without a getter");if("function"==typeof t?e!==t||!a:!t.has(e))throw TypeError("Cannot read private member from an object whose class did not declare it");return"m"===n?a:"a"===n?a.call(e):a?a.value:t.get(e)},C=function(e,t,n,a,i){if("m"===a)throw TypeError("Private method is not writable");if("a"===a&&!i)throw TypeError("Private accessor was defined without a setter");if("function"==typeof t?e!==t||!i:!t.has(e))throw TypeError("Cannot write private member to an object whose class did not declare it");return"a"===a?i.call(e,n):i?i.value=n:t.set(e,n),n};class I extends Event{get detail(){return v(this,a,"f")}get type(){return"wallet-standard:register-wallet"}constructor(e){super("wallet-standard:register-wallet",{bubbles:!1,cancelable:!1,composed:!1}),a.set(this,void 0),C(this,a,e,"f")}preventDefault(){throw Error("preventDefault cannot be called")}stopImmediatePropagation(){throw Error("stopImmediatePropagation cannot be called")}stopPropagation(){throw Error("stopPropagation cannot be called")}}a=new WeakMap;var S=n(80956),E=n(42443),x=n(97122),N=n(79289),T=n(98747),z=n(46345),A=n(64978),D=function(e,t,n,a){if("a"===n&&!a)throw TypeError("Private accessor was defined without a getter");if("function"==typeof t?e!==t||!a:!t.has(e))throw TypeError("Cannot read private member from an object whose class did not declare it");return"m"===n?a:"a"===n?a.call(e):a?a.value:t.get(e)},k=function(e,t,n,a,i){if("m"===a)throw TypeError("Private method is not writable");if("a"===a&&!i)throw TypeError("Private accessor was defined without a setter");if("function"==typeof t?e!==t||!i:!t.has(e))throw TypeError("Cannot write private member to an object whose class did not declare it");return"a"===a?i.call(e,n):i?i.value=n:t.set(e,n),n};class O{constructor(){i.add(this),r.set(this,{}),s.set(this,"1.0.0"),o.set(this,"MetaMask"),l.set(this,"data:image/svg+xml;base64,PHN2ZyBmaWxsPSJub25lIiBoZWlnaHQ9IjMxIiB2aWV3Qm94PSIwIDAgMzEgMzEiIHdpZHRoPSIzMSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB4bWxuczp4bGluaz0iaHR0cDovL3d3dy53My5vcmcvMTk5OS94bGluayI+PGxpbmVhckdyYWRpZW50IGlkPSJhIiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgeDE9IjIwLjI1IiB4Mj0iMjYuNTcxIiB5MT0iMjcuMTczIiB5Mj0iMTkuODU4Ij48c3RvcCBvZmZzZXQ9Ii4wOCIgc3RvcC1jb2xvcj0iIzk5NDVmZiIvPjxzdG9wIG9mZnNldD0iLjMiIHN0b3AtY29sb3I9IiM4NzUyZjMiLz48c3RvcCBvZmZzZXQ9Ii41IiBzdG9wLWNvbG9yPSIjNTQ5N2Q1Ii8+PHN0b3Agb2Zmc2V0PSIuNiIgc3RvcC1jb2xvcj0iIzQzYjRjYSIvPjxzdG9wIG9mZnNldD0iLjcyIiBzdG9wLWNvbG9yPSIjMjhlMGI5Ii8+PHN0b3Agb2Zmc2V0PSIuOTciIHN0b3AtY29sb3I9IiMxOWZiOWIiLz48L2xpbmVhckdyYWRpZW50PjxnIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iLjA5NCI+PHBhdGggZD0ibTI2LjEwOSAzLjY0My05LjM2OSA2Ljk1OSAxLjczMy00LjEwNSA3LjYzNy0yLjg1M3oiIGZpbGw9IiNlMjc2MWIiIHN0cm9rZT0iI2UyNzYxYiIvPjxnIGZpbGw9IiNlNDc2MWIiIHN0cm9rZT0iI2U0NzYxYiI+PHBhdGggZD0ibTQuNDgxIDMuNjQzIDkuMjk0IDcuMDI0LTEuNjQ4LTQuMTcxem0xOC4yNTggMTYuMTMtMi40OTUgMy44MjMgNS4zMzkgMS40NjkgMS41MzUtNS4yMDctNC4zNzgtLjA4NXptLTE5LjI0Ny4wODUgMS41MjUgNS4yMDcgNS4zMzktMS40NjktMi40OTUtMy44MjN6Ii8+PHBhdGggZD0ibTEwLjA1NSAxMy4zMTMtMS40ODggMi4yNTEgNS4zMDEuMjM1LS4xODgtNS42OTd6bTEwLjQ4IDAtMy42NzItMy4yNzctLjEyMiA1Ljc2MyA1LjI5Mi0uMjM1LTEuNDk3LTIuMjUxem0tMTAuMTc4IDEwLjI4MyAzLjE4My0xLjU1NC0yLjc0OS0yLjE0Ny0uNDMzIDMuNzAxem02LjY5NS0xLjU1NCAzLjE5MiAxLjU1NC0uNDQzLTMuNzAxeiIvPjwvZz48cGF0aCBkPSJtMjAuMjQ0IDIzLjU5Ni0zLjE5Mi0xLjU1NC4yNTQgMi4wODEtLjAyOC44NzZ6bS05Ljg4NyAwIDIuOTY2IDEuNDAzLS4wMTktLjg3Ni4yMzUtMi4wODEtMy4xODMgMS41NTR6IiBmaWxsPSIjZDdjMWIzIiBzdHJva2U9IiNkN2MxYjMiLz48cGF0aCBkPSJtMTMuMzY5IDE4LjUyMS0yLjY1NS0uNzgxIDEuODc0LS44NTd6bTMuODUxIDAgLjc4MS0xLjYzOCAxLjg4My44NTctMi42NjUuNzgxeiIgZmlsbD0iIzIzMzQ0NyIgc3Ryb2tlPSIjMjMzNDQ3Ii8+PHBhdGggZD0ibTEwLjM1NyAyMy41OTYuNDUyLTMuODIzLTIuOTQ3LjA4NXptOS40MzUtMy44MjMuNDUyIDMuODIzIDIuNDk1LTMuNzM4em0yLjI0MS00LjIwOS01LjI5Mi4yMzUuNDkgMi43MjEuNzgyLTEuNjM4IDEuODgzLjg1N3ptLTExLjMxOCAyLjE3NSAxLjg4My0uODU3Ljc3MiAxLjYzOC40OTktMi43MjEtNS4zMDEtLjIzNXoiIGZpbGw9IiNjZDYxMTYiIHN0cm9rZT0iI2NkNjExNiIvPjxwYXRoIGQ9Im04LjU2NyAxNS41NjQgMi4yMjIgNC4zMzEtLjA3NS0yLjE1NnptMTEuMzI4IDIuMTc1LS4wOTQgMi4xNTYgMi4yMzItNC4zMzEtMi4xMzcgMi4xNzV6bS02LjAyNi0xLjk0LS40OTkgMi43MjEuNjIxIDMuMjExLjE0MS00LjIyOC0uMjY0LTEuNzA0em0yLjg3MiAwLS4yNTQgMS42OTUuMTEzIDQuMjM3LjYzMS0zLjIxMXoiIGZpbGw9IiNlNDc1MWYiIHN0cm9rZT0iI2U0NzUxZiIvPjxwYXRoIGQ9Im0xNy4yMyAxOC41Mi0uNjMxIDMuMjExLjQ1Mi4zMTEgMi43NS0yLjE0Ny4wOTQtMi4xNTZ6bS02LjUxNi0uNzgxLjA3NSAyLjE1NiAyLjc1IDIuMTQ3LjQ1Mi0uMzExLS42MjItMy4yMTF6IiBmaWxsPSIjZjY4NTFiIiBzdHJva2U9IiNmNjg1MWIiLz48cGF0aCBkPSJtMTcuMjc3IDI0Ljk5OS4wMjgtLjg3Ni0uMjM1LS4yMDdoLTMuNTVsLS4yMTcuMjA3LjAxOS44NzYtMi45NjYtMS40MDMgMS4wMzYuODQ4IDIuMSAxLjQ1OWgzLjYwNmwyLjEwOS0xLjQ1OSAxLjAzNi0uODQ4eiIgZmlsbD0iI2MwYWQ5ZSIgc3Ryb2tlPSIjYzBhZDllIi8+PHBhdGggZD0ibTE3LjA1MSAyMi4wNDItLjQ1Mi0uMzExaC0yLjYwOGwtLjQ1Mi4zMTEtLjIzNSAyLjA4MS4yMTctLjIwN2gzLjU1bC4yMzUuMjA3LS4yNTQtMi4wODF6IiBmaWxsPSIjMTYxNjE2IiBzdHJva2U9IiMxNjE2MTYiLz48cGF0aCBkPSJtMjYuNTA1IDExLjA1My44LTMuODQyLTEuMTk2LTMuNTY5LTkuMDU4IDYuNzIzIDMuNDg0IDIuOTQ3IDQuOTI1IDEuNDQxIDEuMDkyLTEuMjcxLS40NzEtLjMzOS43NTMtLjY4Ny0uNTg0LS40NTIuNzUzLS41NzQtLjQ5OS0uMzc3em0tMjMuMjExLTMuODQxLjggMy44NDItLjUwOC4zNzcuNzUzLjU3NC0uNTc0LjQ1Mi43NTMuNjg3LS40NzEuMzM5IDEuMDgzIDEuMjcxIDQuOTI1LTEuNDQxIDMuNDg0LTIuOTQ3LTkuMDU5LTYuNzIzeiIgZmlsbD0iIzc2M2QxNiIgc3Ryb2tlPSIjNzYzZDE2Ii8+PHBhdGggZD0ibTI1LjQ2IDE0Ljc1NC00LjkyNS0xLjQ0MSAxLjQ5NyAyLjI1MS0yLjIzMiA0LjMzMSAyLjkzOC0uMDM4aDQuMzc4bC0xLjY1Ny01LjEwNHptLTE1LjQwNS0xLjQ0MS00LjkyNSAxLjQ0MS0xLjYzOCA1LjEwNGg0LjM2OWwyLjkyOC4wMzgtMi4yMjItNC4zMzEgMS40ODgtMi4yNTF6bTYuNjg1IDIuNDg2LjMxMS01LjQzMyAxLjQzMS0zLjg3aC02LjM1NmwxLjQxMyAzLjg3LjMyOSA1LjQzMy4xMTMgMS43MTQuMDA5IDQuMjE5aDIuNjFsLjAxOS00LjIxOS4xMjItMS43MTR6IiBmaWxsPSIjZjY4NTFiIiBzdHJva2U9IiNmNjg1MWIiLz48L2c+PGNpcmNsZSBjeD0iMjMuNSIgY3k9IjIzLjUiIGZpbGw9IiMwMDAiIHI9IjYuNSIvPjxwYXRoIGQ9Im0yNy40NzMgMjUuNTQ1LTEuMzEgMS4zNjhjLS4wMjkuMDMtLjA2My4wNTMtLjEwMS4wN2EuMzEuMzEgMCAwIDEgLS4xMjEuMDI0aC02LjIwOWMtLjAzIDAtLjA1OS0uMDA4LS4wODMtLjAyNGEuMTUuMTUgMCAwIDEgLS4wNTYtLjA2NWMtLjAxMi0uMDI2LS4wMTUtLjA1Ni0uMDEtLjA4NHMuMDE4LS4wNTUuMDM5LS4wNzZsMS4zMTEtMS4zNjhjLjAyOC0uMDMuMDYzLS4wNTMuMTAxLS4wNjlhLjMxLjMxIDAgMCAxIC4xMjEtLjAyNWg2LjIwOGMuMDMgMCAuMDU5LjAwOC4wODMuMDI0YS4xNS4xNSAwIDAgMSAuMDU2LjA2NWMuMDEyLjAyNi4wMTUuMDU2LjAxLjA4NHMtLjAxOC4wNTUtLjAzOS4wNzZ6bS0xLjMxLTIuNzU2Yy0uMDI5LS4wMy0uMDYzLS4wNTMtLjEwMS0uMDdhLjMxLjMxIDAgMCAwIC0uMTIxLS4wMjRoLTYuMjA5Yy0uMDMgMC0uMDU5LjAwOC0uMDgzLjAyNHMtLjA0NC4wMzgtLjA1Ni4wNjUtLjAxNS4wNTYtLjAxLjA4NC4wMTguMDU1LjAzOS4wNzZsMS4zMTEgMS4zNjhjLjAyOC4wMy4wNjMuMDUzLjEwMS4wNjlhLjMxLjMxIDAgMCAwIC4xMjEuMDI1aDYuMjA4Yy4wMyAwIC4wNTktLjAwOC4wODMtLjAyNGEuMTUuMTUgMCAwIDAgLjA1Ni0uMDY1Yy4wMTItLjAyNi4wMTUtLjA1Ni4wMS0uMDg0cy0uMDE4LS4wNTUtLjAzOS0uMDc2em0tNi40MzEtLjk4M2g2LjIwOWEuMzEuMzEgMCAwIDAgLjEyMS0uMDI0Yy4wMzgtLjAxNi4wNzMtLjA0LjEwMS0uMDdsMS4zMS0xLjM2OGMuMDItLjAyMS4wMzQtLjA0Ny4wMzktLjA3NnMuMDAxLS4wNTgtLjAxLS4wODRhLjE1LjE1IDAgMCAwIC0uMDU2LS4wNjVjLS4wMjUtLjAxNi0uMDU0LS4wMjQtLjA4My0uMDI0aC02LjIwOGEuMzEuMzEgMCAwIDAgLS4xMjEuMDI1Yy0uMDM4LjAxNi0uMDcyLjA0LS4xMDEuMDY5bC0xLjMxIDEuMzY4Yy0uMDIuMDIxLS4wMzQuMDQ3LS4wMzkuMDc2cy0uMDAxLjA1OC4wMS4wODQuMDMxLjA0OS4wNTYuMDY1LjA1NC4wMjQuMDgzLjAyNHoiIGZpbGw9InVybCgjYSkiLz48L3N2Zz4="),c.set(this,null),d.set(this,(e,t)=>(D(this,r,"f")[e]?.push(t)||(D(this,r,"f")[e]=[t]),()=>D(this,i,"m",h).call(this,e,t))),w.set(this,async()=>{if(!D(this,c,"f")){let e;try{e=(await n.e(61338).then(n.bind(n,61338))).default}catch(e){throw Error("Unable to load Solflare MetaMask SDK")}k(this,c,new e,"f"),D(this,c,"f").on("standard_change",e=>D(this,i,"m",u).call(this,"change",e))}return this.accounts.length||await D(this,c,"f").connect(),{accounts:this.accounts}}),m.set(this,async()=>{D(this,c,"f")&&await D(this,c,"f").disconnect()}),p.set(this,async(...e)=>{if(!D(this,c,"f"))throw new b.kW;return await D(this,c,"f").standardSignAndSendTransaction(...e)}),g.set(this,async(...e)=>{if(!D(this,c,"f"))throw new b.kW;return await D(this,c,"f").standardSignTransaction(...e)}),f.set(this,async(...e)=>{if(!D(this,c,"f"))throw new b.kW;return await D(this,c,"f").standardSignMessage(...e)})}get version(){return D(this,s,"f")}get name(){return D(this,o,"f")}get icon(){return D(this,l,"f")}get chains(){return[S.CE,S.sE,S.re]}get features(){return{[T.u]:{version:"1.0.0",connect:D(this,w,"f")},[z.w]:{version:"1.0.0",disconnect:D(this,m,"f")},[A.j]:{version:"1.0.0",on:D(this,d,"f")},[E.R]:{version:"1.0.0",supportedTransactionVersions:["legacy",0],signAndSendTransaction:D(this,p,"f")},[x.q]:{version:"1.0.0",supportedTransactionVersions:["legacy",0],signTransaction:D(this,g,"f")},[N.F]:{version:"1.0.0",signMessage:D(this,f,"f")}}}get accounts(){return D(this,c,"f")?D(this,c,"f").standardAccounts:[]}}r=new WeakMap,s=new WeakMap,o=new WeakMap,l=new WeakMap,c=new WeakMap,d=new WeakMap,w=new WeakMap,m=new WeakMap,p=new WeakMap,g=new WeakMap,f=new WeakMap,i=new WeakSet,u=function(e,...t){D(this,r,"f")[e]?.forEach(e=>e.apply(null,t))},h=function(e,t){D(this,r,"f")[e]=D(this,r,"f")[e]?.filter(e=>t!==e)};let _=!1;async function U(){let e="solflare-detect-metamask";function t(){window.postMessage({target:"metamask-contentscript",data:{name:"metamask-provider",data:{id:e,jsonrpc:"2.0",method:"wallet_getSnaps"}}},window.location.origin)}function n(a){let i=a.data;i?.target==="metamask-inpage"&&i.data?.name==="metamask-provider"&&(i.data.data?.id===e?(window.removeEventListener("message",n),i.data.data.error||function(){if(!_){var e=new O;let t=({register:t})=>t(e);try{window.dispatchEvent(new I(t))}catch(e){console.error("wallet-standard:register-wallet event could not be dispatched\n",e)}try{window.addEventListener("wallet-standard:app-ready",({detail:e})=>t(e))}catch(e){console.error("wallet-standard:app-ready event listener could not be added\n",e)}_=!0}}()):t())}window.addEventListener("message",n),window.setTimeout(()=>window.removeEventListener("message",n),5e3),t()}class R extends y.DE{constructor(e={}){super(),this.name="Solflare",this.url="https://solflare.com",this.icon="data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiPz48c3ZnIGlkPSJTIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA1MCA1MCI+PGRlZnM+PHN0eWxlPi5jbHMtMXtmaWxsOiMwMjA1MGE7c3Ryb2tlOiNmZmVmNDY7c3Ryb2tlLW1pdGVybGltaXQ6MTA7c3Ryb2tlLXdpZHRoOi41cHg7fS5jbHMtMntmaWxsOiNmZmVmNDY7fTwvc3R5bGU+PC9kZWZzPjxyZWN0IGNsYXNzPSJjbHMtMiIgeD0iMCIgd2lkdGg9IjUwIiBoZWlnaHQ9IjUwIiByeD0iMTIiIHJ5PSIxMiIvPjxwYXRoIGNsYXNzPSJjbHMtMSIgZD0iTTI0LjIzLDI2LjQybDIuNDYtMi4zOCw0LjU5LDEuNWMzLjAxLDEsNC41MSwyLjg0LDQuNTEsNS40MywwLDEuOTYtLjc1LDMuMjYtMi4yNSw0LjkzbC0uNDYuNS4xNy0xLjE3Yy42Ny00LjI2LS41OC02LjA5LTQuNzItNy40M2wtNC4zLTEuMzhoMFpNMTguMDUsMTEuODVsMTIuNTIsNC4xNy0yLjcxLDIuNTktNi41MS0yLjE3Yy0yLjI1LS43NS0zLjAxLTEuOTYtMy4zLTQuNTF2LS4wOGgwWk0xNy4zLDMzLjA2bDIuODQtMi43MSw1LjM0LDEuNzVjMi44LjkyLDMuNzYsMi4xMywzLjQ2LDUuMThsLTExLjY1LTQuMjJoMFpNMTMuNzEsMjAuOTVjMC0uNzkuNDItMS41NCwxLjEzLTIuMTcuNzUsMS4wOSwyLjA1LDIuMDUsNC4wOSwyLjcxbDQuNDIsMS40Ni0yLjQ2LDIuMzgtNC4zNC0xLjQyYy0yLS42Ny0yLjg0LTEuNjctMi44NC0yLjk2TTI2LjgyLDQyLjg3YzkuMTgtNi4wOSwxNC4xMS0xMC4yMywxNC4xMS0xNS4zMiwwLTMuMzgtMi01LjI2LTYuNDMtNi43MmwtMy4zNC0xLjEzLDkuMTQtOC43Ny0xLjg0LTEuOTYtMi43MSwyLjM4LTEyLjgxLTQuMjJjLTMuOTcsMS4yOS04Ljk3LDUuMDktOC45Nyw4Ljg5LDAsLjQyLjA0LjgzLjE3LDEuMjktMy4zLDEuODgtNC42MywzLjYzLTQuNjMsNS44LDAsMi4wNSwxLjA5LDQuMDksNC41NSw1LjIybDIuNzUuOTItOS41Miw5LjE0LDEuODQsMS45NiwyLjk2LTIuNzEsMTQuNzMsNS4yMmgwWiIvPjwvc3ZnPg==",this.supportedTransactionVersions=new Set(["legacy",0]),this._readyState="u"<typeof window||"u"<typeof document?M.Ok.Unsupported:M.Ok.Loadable,this._disconnected=()=>{let e=this._wallet;e&&(e.off("disconnect",this._disconnected),this._wallet=null,this._publicKey=null,this.emit("error",new b.PQ),this.emit("disconnect"))},this._accountChanged=e=>{if(!e)return;let t=this._publicKey;if(t){try{e=new j.PublicKey(e.toBytes())}catch(e){this.emit("error",new b.Kd(e?.message,e));return}t.equals(e)||(this._publicKey=e,this.emit("connect",e))}},this._connecting=!1,this._publicKey=null,this._wallet=null,this._config=e,this._readyState!==M.Ok.Unsupported&&((0,M.qG)(()=>(!!window.solflare?.isSolflare||!!window.SolflareApp)&&(this._readyState=M.Ok.Installed,this.emit("readyStateChange",this._readyState),!0)),U())}get publicKey(){return this._publicKey}get connecting(){return this._connecting}get connected(){return!!this._wallet?.connected}get readyState(){return this._readyState}async autoConnect(){this.readyState===M.Ok.Loadable&&(0,M.Br)()||await this.connect()}async connect(){try{let e,t,a;if(this.connected||this.connecting)return;if(this._readyState!==M.Ok.Loadable&&this._readyState!==M.Ok.Installed)throw new b.AE;if(this.readyState===M.Ok.Loadable&&(0,M.Br)()){let e=encodeURIComponent(window.location.href),t=encodeURIComponent(window.location.origin);window.location.href=`https://solflare.com/ul/v1/browse/${e}?ref=${t}`;return}try{e=(await n.e(3115).then(n.bind(n,3115))).default}catch(e){throw new b.Sz(e?.message,e)}try{t=new e({network:this._config.network})}catch(e){throw new b.Ez(e?.message,e)}if(this._connecting=!0,!t.connected)try{await t.connect()}catch(e){throw new b.Y6(e?.message,e)}if(!t.publicKey)throw new b.Y6;try{a=new j.PublicKey(t.publicKey.toBytes())}catch(e){throw new b.Kd(e?.message,e)}t.on("disconnect",this._disconnected),t.on("accountChanged",this._accountChanged),this._wallet=t,this._publicKey=a,this.emit("connect",a)}catch(e){throw this.emit("error",e),e}finally{this._connecting=!1}}async disconnect(){let e=this._wallet;if(e){e.off("disconnect",this._disconnected),e.off("accountChanged",this._accountChanged),this._wallet=null,this._publicKey=null;try{await e.disconnect()}catch(e){this.emit("error",new b.Y8(e?.message,e))}}this.emit("disconnect")}async sendTransaction(e,t,n={}){try{let a=this._wallet;if(!a)throw new b.kW;try{let{signers:i,...r}=n;return(0,L.Y)(e)?i?.length&&e.sign(i):(e=await this.prepareTransaction(e,t,r),i?.length&&e.partialSign(...i)),r.preflightCommitment=r.preflightCommitment||t.commitment,await a.signAndSendTransaction(e,r)}catch(e){if(e instanceof b.m7)throw e;throw new b.UF(e?.message,e)}}catch(e){throw this.emit("error",e),e}}async signTransaction(e){try{let t=this._wallet;if(!t)throw new b.kW;try{return await t.signTransaction(e)||e}catch(e){throw new b.z4(e?.message,e)}}catch(e){throw this.emit("error",e),e}}async signAllTransactions(e){try{let t=this._wallet;if(!t)throw new b.kW;try{return await t.signAllTransactions(e)||e}catch(e){throw new b.z4(e?.message,e)}}catch(e){throw this.emit("error",e),e}}async signMessage(e){try{let t=this._wallet;if(!t)throw new b.kW;try{return await t.signMessage(e,"utf8")}catch(e){throw new b.K3(e?.message,e)}}catch(e){throw this.emit("error",e),e}}}},31142:(e,t,n)=>{"use strict";function a({reason:e,children:t}){return t}Object.defineProperty(t,"__esModule",{value:!0}),Object.defineProperty(t,"BailoutToCSR",{enumerable:!0,get:function(){return a}}),n(14946)},34865:(e,t,n)=>{"use strict";n.d(t,{b:()=>o,v:()=>l});var a=n(31431);let i=[],r={autoConnect:!1,connecting:!1,connected:!1,disconnecting:!1,select(){s("call","select")},connect:()=>Promise.reject(s("call","connect")),disconnect:()=>Promise.reject(s("call","disconnect")),sendTransaction:()=>Promise.reject(s("call","sendTransaction")),signTransaction:()=>Promise.reject(s("call","signTransaction")),signAllTransactions:()=>Promise.reject(s("call","signAllTransactions")),signMessage:()=>Promise.reject(s("call","signMessage")),signIn:()=>Promise.reject(s("call","signIn"))};function s(e,t){let n=Error(`You have tried to ${e} "${t}" on a WalletContext without providing one. Make sure to render a WalletProvider as an ancestor of the component that uses WalletContext.`);return console.error(n),n}Object.defineProperty(r,"wallets",{get:()=>(s("read","wallets"),i)}),Object.defineProperty(r,"wallet",{get:()=>(s("read","wallet"),null)}),Object.defineProperty(r,"publicKey",{get:()=>(s("read","publicKey"),null)});let o=(0,a.createContext)(r);function l(){return(0,a.useContext)(o)}},35721:(e,t,n)=>{"use strict";Object.defineProperty(t,"__esModule",{value:!0}),Object.defineProperty(t,"default",{enumerable:!0,get:function(){return l}});let a=n(21967),i=n(31431),r=n(31142);function s(e){return{default:e&&"default"in e?e.default:e}}n(80459);let o={loader:()=>Promise.resolve(s(()=>null)),loading:null,ssr:!0},l=function(e){let t={...o,...e},n=(0,i.lazy)(()=>t.loader().then(s)),l=t.loading;function c(e){let s=l?(0,a.jsx)(l,{isLoading:!0,pastDelay:!0,error:null}):null,o=!t.ssr||!!t.loading,c=o?i.Suspense:i.Fragment,d=t.ssr?(0,a.jsxs)(a.Fragment,{children:[null,(0,a.jsx)(n,{...e})]}):(0,a.jsx)(r.BailoutToCSR,{reason:"next/dynamic",children:(0,a.jsx)(n,{...e})});return(0,a.jsx)(c,{...o?{fallback:s}:{},children:d})}return c.displayName="LoadableComponent",c}},36564:(e,t,n)=>{"use strict";n.d(t,{S:()=>s});var a=n(1650),i=n(31431),r=n(54352);let s=({children:e,endpoint:t,config:n={commitment:"confirmed"}})=>{let s=(0,i.useMemo)(()=>new a.Connection(t,n),[t,n]);return i.createElement(r.E.Provider,{value:{connection:s}},e)}},39541:(e,t,n)=>{"use strict";function a(e){return"version"in e}n.d(t,{Y:()=>a})},42578:(e,t)=>{"use strict";Object.defineProperty(t,"__esModule",{value:!0});var n={bindSnapshot:function(){return l},createAsyncLocalStorage:function(){return o},createSnapshot:function(){return c}};for(var a in n)Object.defineProperty(t,a,{enumerable:!0,get:n[a]});let i=Object.defineProperty(Error("Invariant: AsyncLocalStorage accessed in runtime where it is not available"),"__NEXT_ERROR_CODE",{value:"E504",enumerable:!1,configurable:!0});class r{disable(){throw i}getStore(){}run(){throw i}exit(){throw i}enterWith(){throw i}static bind(e){return e}}let s="u">typeof globalThis&&globalThis.AsyncLocalStorage;function o(){return s?new s:new r}function l(e){return s?s.bind(e):r.bind(e)}function c(){return s?s.snapshot():function(e,...t){return e(...t)}}},43168:(e,t,n)=>{"use strict";Object.defineProperty(t,"__esModule",{value:!0}),Object.defineProperty(t,"workAsyncStorageInstance",{enumerable:!0,get:function(){return a}});let a=(0,n(42578).createAsyncLocalStorage)()},54352:(e,t,n)=>{"use strict";n.d(t,{E:()=>i,w:()=>r});var a=n(31431);let i=(0,a.createContext)({});function r(){return(0,a.useContext)(i)}},59353:(e,t,n)=>{"use strict";Object.defineProperty(t,"__esModule",{value:!0}),Object.defineProperty(t,"default",{enumerable:!0,get:function(){return i}});let a=n(17498)._(n(35721));function i(e,t){let n={};"function"==typeof e&&(n.loader=e);let i={...n,...t};return(0,a.default)({...i,modules:i.loadableGenerated?.modules})}("function"==typeof t.default||"object"==typeof t.default&&null!==t.default)&&void 0===t.default.__esModule&&(Object.defineProperty(t.default,"__esModule",{value:!0}),Object.assign(t.default,t),e.exports=t.default)},71021:(e,t,n)=>{"use strict";n.d(t,{DE:()=>o,Xl:()=>l});var a=n(79366),i=n(25948),r=n(39541);class s extends a.Ce{async sendTransaction(e,t,n={}){let a=!0;try{if((0,r.Y)(e)){if(!this.supportedTransactionVersions)throw new i.UF("Sending versioned transactions isn't supported by this wallet");if(!this.supportedTransactionVersions.has(e.version))throw new i.UF(`Sending transaction version ${e.version} isn't supported by this wallet`);try{let a=(e=await this.signTransaction(e)).serialize();return await t.sendRawTransaction(a,n)}catch(e){if(e instanceof i.z4)throw a=!1,e;throw new i.UF(e?.message,e)}}try{let{signers:a,...i}=n;e=await this.prepareTransaction(e,t,i),a?.length&&e.partialSign(...a);let r=(e=await this.signTransaction(e)).serialize();return await t.sendRawTransaction(r,i)}catch(e){if(e instanceof i.z4)throw a=!1,e;throw new i.UF(e?.message,e)}}catch(e){throw a&&this.emit("error",e),e}}async signAllTransactions(e){for(let t of e)if((0,r.Y)(t)){if(!this.supportedTransactionVersions)throw new i.z4("Signing versioned transactions isn't supported by this wallet");if(!this.supportedTransactionVersions.has(t.version))throw new i.z4(`Signing transaction version ${t.version} isn't supported by this wallet`)}let t=[];for(let n of e)t.push(await this.signTransaction(n));return t}}class o extends s{}class l extends o{}},76896:(e,t,n)=>{"use strict";var a,i;n.d(t,{B:()=>a}),(i=a||(a={})).Mainnet="mainnet-beta",i.Testnet="testnet",i.Devnet="devnet"},80459:(e,t,n)=>{"use strict";function a({moduleIds:e}){return null}Object.defineProperty(t,"__esModule",{value:!0}),Object.defineProperty(t,"PreloadChunks",{enumerable:!0,get:function(){return a}}),n(21967),n(54214),n(96060),n(99145),n(73749)},86475:()=>{},96060:(e,t,n)=>{"use strict";Object.defineProperty(t,"__esModule",{value:!0}),Object.defineProperty(t,"workAsyncStorage",{enumerable:!0,get:function(){return a.workAsyncStorageInstance}});let a=n(43168)}}]);