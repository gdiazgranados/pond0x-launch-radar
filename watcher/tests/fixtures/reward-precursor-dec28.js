"use strict";
// Reconstructed Enhanced Transactions-shaped replay from six individually
// inspected public Solana transactions (not captured Helius response bodies).
// The signatures and account/amount/slot/time facts are historical observations.
const {constants:c} = require("../../lib/reward-precursor");
const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function encode58(buf) {
 let n = 0n, result = "";
 for (const byte of buf) n = (n << 8n) + BigInt(byte);
 while (n) { result = ALPHABET[Number(n % 58n)] + result; n /= 58n; }
 for (const byte of buf) { if (byte) break; result = "1" + result; }
 return result;
}
const timestamp = time => Date.parse("2026-12-28T"+time+"Z")/1000;
const instruction = (programId, accounts, data) => ({programId,accounts,data,innerInstructions:[]});
function base(time,slot,signature){return {timestamp:timestamp(time),slot,signature,feePayer:c.DISTRIBUTOR,transactionError:null};}
function transfer(time,slot,signature,recipient,tokenAccount,amount) {
 const data=Buffer.alloc(9);data[0]=3;data.writeBigUInt64LE(BigInt(amount)*1000n,1);
 return {...base(time,slot,signature),instructions:[
  instruction(c.COMPUTE,[],"L22o7M"),instruction(c.COMPUTE,[],"3GAG5eogvTjV"),
  instruction(c.SPL,[c.SOURCE,tokenAccount,c.DISTRIBUTOR],encode58(data))],
  tokenTransfers:[{mint:c.MINT,fromUserAccount:c.DISTRIBUTOR,fromTokenAccount:c.SOURCE,toUserAccount:recipient,toTokenAccount:tokenAccount,tokenAmount:amount}]};
}
function create(time,slot,signature,recipient,tokenAccount) {
 return {...base(time,slot,signature),instructions:[instruction(c.ATA,[c.DISTRIBUTOR,tokenAccount,recipient,c.MINT,c.SYSTEM,c.SPL],"1")],tokenTransfers:[]};
}
const transactions=[
 transfer("12:04:38",486989696,"kDN5k6VuHtPKecjtYQE48NJeyzDyguLhKDqD7AeC4Y4gQv4LWyhAXzLCZVdQHgyeBtHHBy6FahCsd6SnNopwR4W","C912gQ7HejD4EpeyWtPSq4PmbXzCX4hzM9DP7uybb7eh","FPUsT2iWKfZ9bD5oL7ws89fGVVPE27puSm99AmysoSmw",757100000),
 transfer("12:04:45",486989729,"LWhqEPPxpCDyxVDLW9X7Jd9ULoGN8XVW6TWHzbnzN4xeJMzGL7Kih19fu2JM2J4JW8bWz19o1RarqSrdCsUSti1","2ipcqjtcWDk332afWF2KnNStizmrAgaqWwaEq5b7kS4V","FZkdTWCATNQEJVTNaqzwCk2RXx9xpwVCXSbdSNN8pSif",487520000),
 create("12:05:40",486989985,"3giZgQjByAa3MNvg1Ms1RxFYBfMjwGv8sqre35MPCgRiovMDPKBZsGnfpg6m3cQayv8BcpqFK7cgtAWsXRYdgc7C","HSigmE2oV1UXqVUj1G8BHExTzcPeXBRyQJkvpJp7vWEm","3NAmu8iaX4sH9g617xwWNses7A4MfiYftZUjXYpyPxPn"),
 transfer("12:05:50",486990032,"34qYqCmRFBgmvubAyS97iLkJedLRHLYLX4nsAsaE7t7SaY5eCoR4a9NnKRSLwPZPryy99aRNdvJHK99tiqtHfUgW","HSigmE2oV1UXqVUj1G8BHExTzcPeXBRyQJkvpJp7vWEm","3NAmu8iaX4sH9g617xwWNses7A4MfiYftZUjXYpyPxPn",563900000),
 transfer("12:06:42",486990268,"52w68bmqTTGN8koz2gEevUfA4gEpGma8LwtiXtwNSQk9Tv3Z6PiJPmMTuyt38L2jzu7k46Hzhyws37uPYkMsjVan","2Fb6w27jungs6fEmPd2GHLFvkt4YZoHgLgZshMx1VBrq","G4K4ALBdi9zQnV6q8usrP9nNewx1cXT6zrrWFd659okD",509400000),
 create("12:06:49",486990305,"kFLfc9qxau6HzkwR9D8zmV1J36zpyk1KsVpus2LS4nnnqY8P7GgKydkBAhREckCVPTYV2ktfcyRY6mSi4t2Z6Eo","7tYznuDV7dZ6wFr2h9xyyB7g3ydHaZDkaopN47dEkroL","HNJXYCA6MwaTVDVHEerAwfgdAGa4HECMK2gj1GYv2pij"),
];
module.exports={transactions};
