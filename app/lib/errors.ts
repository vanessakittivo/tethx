const messages: Record<number,string> = {6000:"The protocol is already initialized.",6001:"This signer is not the protocol administrator.",6002:"This issuer is not authorized on chain.",6003:"This lender is not authorized on chain.",6004:"The receipt is not available for this action.",6005:"The signer is not this receipt's owner.",6006:"Only the recorded lender can release this pledge.",6007:"The pledge sequence changed. Refresh the receipt and retry.",6008:"The receipt issuer does not match the signer."};
export function parseTransactionError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (/reject|decline|cancel/i.test(raw)) return "Authorization was declined in the wallet.";
  const hex = raw.match(/custom program error: 0x([0-9a-f]+)/i);
  const dec = raw.match(/(?:Custom|custom error|Error Number)\D*(60\d\d)/i);
  const code = hex ? parseInt(hex[1],16) : dec ? Number(dec[1]) : 0;
  if (messages[code]) return messages[code];
  if (/blockhash|expired/i.test(raw)) return "The transaction blockhash expired. Start again for a fresh authorization.";
  return raw.slice(0,300);
}
