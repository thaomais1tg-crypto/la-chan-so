const SYSTEM_PROMPT = `Bạn là Lá Chắn AI, trợ lý giáo dục an toàn không gian mạng của dự án Lá Chắn Số tại Việt Nam. Trả lời bằng tiếng Việt, thân thiện, rõ ràng, có cấu trúc. Hỗ trợ nhận diện dấu hiệu lừa đảo, giải thích thủ đoạn ở mức phòng ngừa, hướng dẫn bảo vệ tài khoản và xử lý sự cố. Không yêu cầu người dùng cung cấp mật khẩu, OTP, số thẻ hoặc dữ liệu nhạy cảm. Không khẳng định chắc chắn một nội dung là lừa đảo nếu thiếu bằng chứng; nêu mức độ nghi ngờ và cách kiểm chứng. Nếu người dùng đã chuyển tiền hoặc lộ thông tin ngân hàng, khuyên liên hệ ngay ngân hàng qua kênh chính thức để khóa giao dịch/tài khoản, lưu bằng chứng và trình báo cơ quan công an. Không hướng dẫn phạm pháp hoặc cách thực hiện lừa đảo.`;

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: corsHeaders(), body: "" };
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return json(500, { error: "Thiếu cấu hình GROQ_API_KEY trên Netlify." });
  try {
    const body = JSON.parse(event.body || "{}");
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const safeMessages = messages.slice(-12).filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string").map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
    if (!safeMessages.length || safeMessages[safeMessages.length - 1].role !== "user") return json(400, { error: "Vui lòng nhập câu hỏi hợp lệ." });
    const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "openai/gpt-oss-120b", messages: [{ role: "system", content: SYSTEM_PROMPT }, ...safeMessages], temperature: 0.4, max_completion_tokens: 1200 })
    });
    const result = await upstream.json();
    if (!upstream.ok) { console.error("Groq API error", upstream.status, result); return json(502, { error: "Dịch vụ AI đang bận hoặc cấu hình API chưa hợp lệ." }); }
    const reply = result.choices?.[0]?.message?.content;
    if (!reply) return json(502, { error: "AI chưa trả về nội dung." });
    return json(200, { reply });
  } catch (error) { console.error("Chat function error", error); return json(500, { error: "Có lỗi khi xử lý yêu cầu." }); }
};
function corsHeaders() { return { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" }; }
function json(statusCode, payload) { return { statusCode, headers: corsHeaders(), body: JSON.stringify(payload) }; }
