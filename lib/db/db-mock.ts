export let mockWorkspaceMember: unknown = null

export function setMockWorkspaceMember(member: unknown) {
  mockWorkspaceMember = member
}

export const db = {
  query: {
    workspaceMembers: {
      findFirst: async () => {
        return mockWorkspaceMember
      },
    },
  },
}
