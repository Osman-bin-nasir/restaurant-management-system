export const handleAdminSockets = (socket) => {
  if (socket.user?.role) {
    socket.join(`role:${socket.user.role}`);
  }
};
