/* Backend ConnectLife chạy cùng origin trên Cloudflare Workers + D1. */
var G = window.G || (window.G = {});
G.CLOUD_URL = G.CLOUD_URL || (location.origin + '/api');
G.CLOUD_KEY = G.CLOUD_KEY || 'connectlife-worker-v1';
G.CLOUD_GOOGLE = false;
/* Kho giọng đọc (audio/, khoảng 24.000 tệp mp3): để trống là tải cùng chỗ với app. Khi lượng người dùng tăng, chép thư mục audio/
   lên CDN (Cloudflare R2, Bunny…) rồi ghi địa chỉ vào đây, kết thúc bằng dấu /, ví dụ 'https://cdn.connectlife.vn/audio/'.
   Lưu ý: giọng đọc trên CDN chỉ được giữ bằng bộ nhớ đệm thường của trình duyệt; muốn học offline trọn vẹn thì để trống (cùng chỗ với app). */
G.AUDIO_BASE = G.AUDIO_BASE || '';
/* AI đi qua Cloudflare Worker; khoá Anthropic chỉ nằm trong Worker Secret. */
G.AI_TALK_URL = G.AI_TALK_URL !== undefined ? G.AI_TALK_URL : (G.CLOUD_URL ? G.CLOUD_URL + '/functions/v1/talk' : false);
