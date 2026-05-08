"use server";

export async function inviteMember(data: { email: string; role: "member" | "viewer" }) {
  // TODO: implement
}

export async function acceptInvite(token: string) {
  // TODO: implement
}

export async function revokeInvite(inviteId: string) {
  // TODO: implement
}
