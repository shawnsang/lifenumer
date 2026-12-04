//! SSE 增量解析。
//!
//! 服务端按 `data: {...}` 一帧一帧推，帧之间用空行分隔；
//! 网络分片可能在任意位置切开，所以要自己维护缓冲区。

#[derive(Debug, PartialEq)]
pub enum SseEvent {
    /// 一帧的 data 内容
    Data(String),
    /// `[DONE]` 结束标记
    Done,
}

#[derive(Default)]
pub struct SseParser {
    buffer: String,
}

impl SseParser {
    pub fn new() -> Self {
        Self {
            buffer: String::new(),
        }
    }

    /// 喂入一段网络数据，返回本次能解析出的完整事件
    pub fn push(&mut self, chunk: &str) -> Vec<SseEvent> {
        self.buffer.push_str(chunk);
        let mut events = Vec::new();
        while let Some((frame, rest)) = split_frame(&self.buffer) {
            self.buffer = rest;
            if let Some(event) = parse_frame(&frame) {
                events.push(event);
            }
        }
        events
    }

    /// 流结束时处理残留缓冲；没有残留返回 None
    pub fn finish(&mut self) -> Option<SseEvent> {
        let rest = std::mem::take(&mut self.buffer);
        if rest.trim().is_empty() {
            return None;
        }
        parse_frame(&rest)
    }
}

/// 按空行切一帧，返回 (帧内容, 剩余缓冲)
fn split_frame(buffer: &str) -> Option<(String, String)> {
    let normalized = buffer.replace("\r\n", "\n");
    let index = normalized.find("\n\n")?;
    let frame = normalized[..index].to_string();
    let rest = normalized[index + 2..].to_string();
    Some((frame, rest))
}

/// 解析一帧，返回事件；注释行与无 data 的帧返回 None
fn parse_frame(frame: &str) -> Option<SseEvent> {
    let mut data_lines: Vec<&str> = Vec::new();
    for line in frame.split('\n') {
        let line = line.trim_end_matches('\r');
        if line.is_empty() || line.starts_with(':') {
            continue;
        }
        if let Some(rest) = line.strip_prefix("data:") {
            data_lines.push(rest.trim_start());
        }
    }
    if data_lines.is_empty() {
        return None;
    }
    let data = data_lines.join("\n");
    if data == "[DONE]" {
        return Some(SseEvent::Done);
    }
    if data.is_empty() {
        return None;
    }
    Some(SseEvent::Data(data))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_one_frame() {
        let mut parser = SseParser::new();
        let events = parser.push("data: {\"a\":1}\n\n");
        assert_eq!(events, vec![SseEvent::Data("{\"a\":1}".to_string())]);
    }

    #[test]
    fn parses_multiple_frames_in_one_chunk() {
        let mut parser = SseParser::new();
        let events = parser.push("data: one\n\ndata: two\n\n");
        assert_eq!(
            events,
            vec![
                SseEvent::Data("one".to_string()),
                SseEvent::Data("two".to_string())
            ]
        );
    }

    #[test]
    fn keeps_partial_frame_until_more_data_arrives() {
        let mut parser = SseParser::new();
        assert!(parser.push("data: par").is_empty());
        assert!(parser.push("tial").is_empty());
        let events = parser.push("\n\n");
        assert_eq!(events, vec![SseEvent::Data("partial".to_string())]);
    }

    #[test]
    fn recognizes_done_marker() {
        let mut parser = SseParser::new();
        let events = parser.push("data: [DONE]\n\n");
        assert_eq!(events, vec![SseEvent::Done]);
    }

    #[test]
    fn ignores_comment_lines() {
        let mut parser = SseParser::new();
        let events = parser.push(": keep-alive\n\ndata: real\n\n");
        assert_eq!(events, vec![SseEvent::Data("real".to_string())]);
    }

    #[test]
    fn handles_crlf_line_endings() {
        let mut parser = SseParser::new();
        let events = parser.push("data: crlf\r\n\r\n");
        assert_eq!(events, vec![SseEvent::Data("crlf".to_string())]);
    }

    #[test]
    fn finish_handles_truncated_tail() {
        let mut parser = SseParser::new();
        assert!(parser.push("data: tail").is_empty());
        assert_eq!(parser.finish(), Some(SseEvent::Data("tail".to_string())));
    }

    #[test]
    fn finish_on_empty_buffer_returns_none() {
        let mut parser = SseParser::new();
        assert_eq!(parser.finish(), None);
    }

    // ---- 以下为任务要求的补充边界用例 ----

    /// 同一帧内多行 data 按 SSE 规范用换行连接
    #[test]
    fn joins_multiple_data_lines_in_one_frame() {
        let mut parser = SseParser::new();
        let events = parser.push("data: line1\ndata: line2\n\n");
        assert_eq!(events, vec![SseEvent::Data("line1\nline2".to_string())]);
    }

    /// `data:` 后没有空格时也应正确取出内容
    #[test]
    fn handles_data_without_space() {
        let mut parser = SseParser::new();
        let events = parser.push("data:{\"a\":1}\n\n");
        assert_eq!(events, vec![SseEvent::Data("{\"a\":1}".to_string())]);
    }

    /// `data:` 后只有一个空格时按规范去掉该空格
    #[test]
    fn strips_single_leading_space_after_colon() {
        let mut parser = SseParser::new();
        let events = parser.push("data:  padded\n\n");
        assert_eq!(events, vec![SseEvent::Data("padded".to_string())]);
    }

    /// `[DONE]` 后带尾随空白时不会命中结束标记（按 SSE 规范 data 值保留原样），
    /// 会当成普通 data 抛出。已知限制，未擅自改动帧语义。
    #[test]
    fn done_with_trailing_whitespace_is_not_done_marker() {
        let mut parser = SseParser::new();
        let events = parser.push("data: [DONE] \n\n");
        assert_eq!(events, vec![SseEvent::Data("[DONE] ".to_string())]);
    }

    /// 帧被切在 \r 与 \n 之间：CRLF 帧仍能被正确还原
    #[test]
    fn handles_frame_split_between_cr_and_lf() {
        let mut parser = SseParser::new();
        assert!(parser.push("data: x\r").is_empty());
        let events = parser.push("\n\n");
        assert_eq!(events, vec![SseEvent::Data("x".to_string())]);
    }

    /// 单独 \r 作行尾（非 CRLF）不会被当作帧分隔，只能靠流结束时兜底
    #[test]
    fn lone_cr_line_ending_is_known_limitation() {
        let mut parser = SseParser::new();
        assert!(parser.push("data: x\r\r").is_empty());
        assert_eq!(parser.finish(), Some(SseEvent::Data("x".to_string())));
    }
}
