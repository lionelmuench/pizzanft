import { openClaim } from "./crypto.js";

const $ = id => document.getElementById(id);
let gift, active = 0;
const status = message => { $("status").textContent = message; };

function hide() {
    active++;
    $("private-key").value = "";
    $("password").value = "";
    $("secret").hidden = true;
}

$("claim").addEventListener("submit", async event => {
    event.preventDefault();
    const password = $("password").value.trim();
    hide();
    const attempt = active;
    try {
        const key = await openClaim(gift, password);
        if (attempt !== active) return;
        $("private-key").value = key;
        $("secret").hidden = false;
        status("");
    } catch {
        if (attempt === active) status("Password does not match this gift.");
    }
});

$("copy").addEventListener("click", async () => {
    if ($("secret").hidden) return;
    try {
        await navigator.clipboard.writeText($("private-key").value);
        status("Copied.");
    } catch {
        $("private-key").select();
        status("Copy is unavailable. The key is selected.");
    }
});
$("hide").addEventListener("click", () => { hide(); status(""); });
document.addEventListener("visibilitychange", () => { if (document.hidden) hide(); });
window.addEventListener("pagehide", hide);

try {
    const token = new URLSearchParams(location.search).get("gift");
    if (!/^(?:[0-9]|[1-3][0-9]|4[0-4])$/.test(token ?? "")) throw new Error("Gift link required.");
    if (!isSecureContext || !crypto.subtle) throw new Error("HTTPS required.");
    const response = await fetch("./gifts.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Gift unavailable.");
    const gifts = await response.json();
    gift = gifts[Number(token)];
    if (gift?.id !== Number(token) || !/^0x[0-9a-f]{40}$/i.test(gift.address)) {
        throw new Error("Gift unavailable.");
    }
    $("title").textContent = gift.name;
    $("wallet").textContent = gift.address;
    $("wallet").hidden = false;
    if (/^0x[0-9a-f]{40}$/i.test(gift.contract ?? "")) {
        $("nft-link").href = `https://opensea.io/item/base/${gift.contract}/${gift.id}`;
        $("nft").hidden = false;
    }
    $("claim").hidden = false;
} catch (error) {
    status(error.message);
}
