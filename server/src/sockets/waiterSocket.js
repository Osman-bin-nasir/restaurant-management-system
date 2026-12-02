export const handleWaiterSockets = (socket) => {
  if (socket.user?.id) {
    socket.join(socket.user.id);
  }
};
