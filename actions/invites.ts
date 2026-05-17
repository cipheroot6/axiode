"use server";

export async function inviteMember(data: { email: string; role: "member" | "viewer" }) {
  void data;
  // TODO: implement
}

export async function acceptInvite(token: string) {
  void token;
  // TODO: implement
}

export async function revokeInvite(inviteId: string) {
  void inviteId;
  // TODO: implement
}
