export type WhitelistEntry = {
  id: string;
  name: string;
  address: string;
  chainId: number | "*";
};

export type TxRequest = {
  id: string;
  origin: string;
  chainId: number | null;
  to: string | null;
  method: string;
  params: unknown[];
  whitelistStatus: "allowed" | "not_allowed" | "unknown";
  matchedEntry?: WhitelistEntry;
  reason?: string;
};

export type ApprovalResult = {
  id: string;
  approved: boolean;
  reason?: string;
};
