// Simple persistent store backed by localStorage.
// Works on your real phone (unlike the sandbox storage used inside Claude).
// Plenty for a personal meal log — data stays on the device.
const store = {
  get(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  },
};
export default store;
