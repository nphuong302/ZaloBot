# Chọn & đổi nhà cung cấp LLM

Bot dùng LLM cho 2 việc: **triage** bài tự luận/ảnh (`src/grading/llmTriage.js`) và
**sinh quest** cá nhân hoá (`src/quests/questGenerator.js`). Cả hai đều gọi qua một
lớp chung `src/llm/index.js`, nên đổi provider chỉ là sửa `.env` — không đụng code.

Danh sách provider nằm trong `src/llm/providers.js`. Tất cả đều nói chuẩn
OpenAI chat-completions, nên chỉ cần 1 thư viện (`openai`) cho mọi provider.

## Bảng provider

| `LLM_PROVIDER` | Model mặc định | Ảnh (vision) | Free tier | Lấy key |
|---|---|:---:|---|---|
| `gemini` **(mặc định)** | `gemini-2.5-flash` | ✅ | ~1500 req/ngày, không cần thẻ | https://aistudio.google.com/apikey |
| `groq` | `llama-3.3-70b-versatile` | ❌ | ~1000 req/ngày, 30 req/phút | https://console.groq.com/keys |
| `openrouter` | `google/gemini-2.0-flash-exp:free` | ✅ | 50 req/ngày với model `:free` | https://openrouter.ai/keys |
| `cerebras` | `llama-3.3-70b` | ❌ | free tier, tốc độ rất cao | https://cloud.cerebras.ai |
| `ollama` | `llama3.2` | ❌ | miễn phí hoàn toàn, chạy offline | https://ollama.com |
| `openai` | `gpt-4o-mini` | ✅ | trả phí | https://platform.openai.com/api-keys |

> **Quan trọng:** học sinh nộp bài bằng **ảnh chụp** (`photo_submit`). Provider không có
> vision sẽ ném lỗi khi gặp ảnh, và bài đó rơi vào `needs_review` cho cô duyệt tay —
> bài không bao giờ bị mất, nhưng cô phải chấm thủ công. Muốn bot tự lọc ảnh thì
> chọn `gemini`, `openrouter` hoặc `openai`.

Free tier thay đổi theo thời gian — kiểm tra lại trang của provider trước khi phụ thuộc vào con số trên.

## Cấu hình trong .env

Tối thiểu — dùng Gemini (khuyến nghị để test miễn phí):

```
LLM_PROVIDER=gemini
GEMINI_API_KEY=AIza...
```

Đổi sang Groq: lấy key ở link trên rồi sửa 2 dòng

```
LLM_PROVIDER=groq
GROQ_API_KEY=gsk_...
```

### Các biến tuỳ chọn

| Biến | Ý nghĩa |
|---|---|
| `LLM_API_KEY` | Key dùng chung, **ưu tiên cao hơn** key riêng của provider (`GEMINI_API_KEY`…). Tiện khi đổi provider liên tục. |
| `LLM_TRIAGE_MODEL` | Ghi đè model cho việc triage. Để trống = model mặc định của provider. |
| `LLM_QUEST_MODEL` | Ghi đè model cho việc sinh quest. |
| `LLM_BASE_URL` | Ghi đè base URL (proxy, self-host, Ollama chạy port khác…). |
| `TRIAGE_CONFIDENCE_THRESHOLD` | Mặc định `0.75`. Bot chỉ tự chấm `graded` khi model trả `completed=true` **và** confidence ≥ ngưỡng này; thấp hơn → `needs_review`. |

Ví dụ dùng model to hơn cho bài viết band 6.5 nhưng model nhanh cho quest:

```
LLM_PROVIDER=gemini
GEMINI_API_KEY=AIza...
LLM_TRIAGE_MODEL=gemini-2.5-pro
LLM_QUEST_MODEL=gemini-2.5-flash
```

### Chạy local hoàn toàn (Ollama)

```
LLM_PROVIDER=ollama
```

Không cần API key. Cần cài Ollama và chạy `ollama pull llama3.2` trước.
Không có vision → mọi bài ảnh sẽ vào `needs_review`.

## Kiểm tra sau khi đổi

```
node -e "const c=require('./config/config'); console.log(c.llm.provider, c.llm.triageModel, 'vision='+c.llm.supportsVision)"
npm run smoke-test
```

`smoke-test` cố tình **không** gọi API thật (nó xoá key trong bộ nhớ), nên nó chỉ xác nhận
config hợp lệ và pipeline chạy — không xác nhận key của bạn còn hạn mức. Muốn thử key thật:
bật server rồi cho học sinh (hoặc chính mình) nhắn một bài nộp tự luận.

Nếu `LLM_PROVIDER` viết sai tên, bot **báo lỗi ngay khi khởi động** và liệt kê các giá trị hợp lệ.

## Thêm provider mới

Thêm 1 entry vào `PROVIDERS` trong `src/llm/providers.js`:

```js
myprovider: {
  label: 'Tên hiển thị',
  baseURL: 'https://api.example.com/v1',   // endpoint OpenAI-compatible
  apiKeyEnv: 'MYPROVIDER_API_KEY',         // null nếu không cần key (như Ollama)
  defaultModel: 'model-id',
  vision: false,        // có nhận ảnh không
  jsonSchema: true,     // false -> bot tự nhét schema vào prompt (json_object mode)
  freeTier: 'mô tả ngắn',
  keysUrl: 'https://...',
},
```

Không cần sửa gì thêm — `config/config.js` và `src/llm/index.js` tự đọc map này.
