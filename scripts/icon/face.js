// 子犬の顔（柴犬風）。viewBox 0 0 1024 1024、中心 512
module.exports = function face({ mono = false } = {}) {
  const c = mono
    ? { fur: "#fff", furDark: "#fff", cream: "none", ink: "#000", inner: "none", blush: "none", tongue: "none" }
    : { fur: "#F0A35E", furDark: "#D9823C", cream: "#FFF3E2", ink: "#3B2A20", inner: "#F7C9A8", blush: "#FF9C9C", tongue: "#FF7A8A" };
  if (mono) {
    return `
    <path d="M300 420 L330 230 Q340 200 370 215 L470 300 Z" fill="#fff"/>
    <path d="M724 420 L694 230 Q684 200 654 215 L554 300 Z" fill="#fff"/>
    <ellipse cx="512" cy="540" rx="250" ry="225" fill="#fff"/>`;
  }
  return `
  <!-- 耳 -->
  <path d="M296 430 L322 228 Q332 192 366 210 L478 300 Z" fill="${c.fur}" stroke="${c.ink}" stroke-width="14" stroke-linejoin="round"/>
  <path d="M728 430 L702 228 Q692 192 658 210 L546 300 Z" fill="${c.fur}" stroke="${c.ink}" stroke-width="14" stroke-linejoin="round"/>
  <path d="M330 380 L346 262 L420 318 Z" fill="${c.inner}"/>
  <path d="M694 380 L678 262 L604 318 Z" fill="${c.inner}"/>
  <!-- 顔 -->
  <ellipse cx="512" cy="540" rx="250" ry="225" fill="${c.fur}" stroke="${c.ink}" stroke-width="14"/>
  <!-- ほほとマズル（クリーム） -->
  <path d="M290 600 Q300 470 420 500 Q470 520 512 520 Q554 520 604 500 Q724 470 734 600 Q720 750 512 760 Q304 750 290 600 Z" fill="${c.cream}"/>
  <!-- まゆ -->
  <ellipse cx="420" cy="432" rx="26" ry="16" fill="${c.cream}"/>
  <ellipse cx="604" cy="432" rx="26" ry="16" fill="${c.cream}"/>
  <!-- 目 -->
  <ellipse cx="420" cy="500" rx="34" ry="40" fill="${c.ink}"/>
  <ellipse cx="604" cy="500" rx="34" ry="40" fill="${c.ink}"/>
  <circle cx="432" cy="486" r="12" fill="#fff"/>
  <circle cx="616" cy="486" r="12" fill="#fff"/>
  <!-- ほっぺ -->
  <ellipse cx="350" cy="590" rx="36" ry="22" fill="${c.blush}" opacity="0.7"/>
  <ellipse cx="674" cy="590" rx="36" ry="22" fill="${c.blush}" opacity="0.7"/>
  <!-- 鼻と口 -->
  <ellipse cx="512" cy="578" rx="40" ry="28" fill="${c.ink}"/>
  <ellipse cx="500" cy="568" rx="12" ry="7" fill="#fff" opacity="0.6"/>
  <path d="M512 606 L512 634 M512 634 Q480 668 452 640 M512 634 Q544 668 572 640" stroke="${c.ink}" stroke-width="12" fill="none" stroke-linecap="round"/>
  <path d="M492 652 Q512 700 532 652 Z" fill="${c.tongue}"/>`;
};
