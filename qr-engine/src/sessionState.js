const state = {
  status: "disconnected",
  phone: null,
  name: null,
  qr: null,
  lastError: null,
  updatedAt: new Date().toISOString(),
};

function updateSessionState(patch) {
  Object.assign(state, patch, {
    updatedAt: new Date().toISOString(),
  });
}

function getSessionState() {
  return { ...state };
}

module.exports = {
  updateSessionState,
  getSessionState,
};
