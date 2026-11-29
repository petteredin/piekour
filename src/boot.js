// The game takes keys only while its canvas has focus. In the desktop app the
// canvas is the whole window, so keep it focused.
const canvas = document.getElementById('game');
canvas.focus();
canvas.addEventListener('blur', () => setTimeout(() => canvas.focus(), 0));
window.addEventListener('focus', () => canvas.focus());
