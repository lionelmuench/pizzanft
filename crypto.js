const format = "pizza-gift-claim-v1";
const text = new TextEncoder();
const encode = value => btoa(String.fromCharCode(...new Uint8Array(value)))
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const decode = value => Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
const aad = ({ id, address, name, contract }) => text.encode(JSON.stringify([format, id, address, name, contract]));

export async function makePassword(material, gift) {
    const bytes = await crypto.subtle.deriveBits({
        name: "HKDF", hash: "SHA-256", salt: text.encode(format),
        info: text.encode(JSON.stringify([gift.id, gift.address]))
    }, material, 256);
    return `pg1_${encode(bytes)}`;
}

async function passwordKey(password, usage) {
    if (!/^pg1_[A-Za-z0-9_-]{43}$/.test(password)) throw new Error("Invalid password.");
    const key = decode(password.slice(4));
    if (`pg1_${encode(key)}` !== password) throw new Error("Invalid password.");
    return crypto.subtle.importKey("raw", key, "AES-GCM", false, [usage]);
}

export async function sealClaim(gift, password, privateKey) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad(gift) },
        await passwordKey(password, "encrypt"), text.encode(privateKey));
    return { ...gift, iv: encode(iv), encrypted: encode(encrypted) };
}

export async function openClaim(gift, password) {
    const iv = decode(gift.iv);
    if (iv.length !== 12 || !/^0x[0-9a-f]{40}$/i.test(gift.address)) throw new Error("Invalid gift record.");
    const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: aad(gift) },
        await passwordKey(password, "decrypt"), decode(gift.encrypted));
    const privateKey = new TextDecoder().decode(decrypted);
    if (!/^0x[0-9a-f]{64}$/i.test(privateKey)) throw new Error("Invalid gift key.");
    return privateKey;
}
