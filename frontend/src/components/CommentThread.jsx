import React, { useState } from 'react';

export default function CommentThread({ comment, onReply, isStaff, depth = 0 }) {
  const [replying, setReplying] = useState(false);
  const [replyBody, setReplyBody] = useState('');
  const [replyInternal, setReplyInternal] = useState(false);

  const submitReply = async (e) => {
    e.preventDefault();
    if (!replyBody.trim()) return;
    await onReply({ body: replyBody, parent: comment._id, isInternalNote: replyInternal });
    setReplyBody('');
    setReplying(false);
    setReplyInternal(false);
  };

  return (
    <div className={`comment-thread depth-${Math.min(depth, 4)}`}>
      <div className={`comment ${comment.isInternalNote ? 'comment-internal' : ''}`}>
        <div className="comment-header">
          <span className="avatar avatar-sm" style={{ background: comment.author?.avatarColor }}>
            {comment.author?.name?.charAt(0).toUpperCase()}
          </span>
          <span className="comment-author">{comment.author?.name}</span>
          <span className="comment-role">({comment.author?.role})</span>
          {comment.isInternalNote && <span className="badge badge-internal">Internal Note</span>}
          <span className="comment-time">{new Date(comment.createdAt).toLocaleString()}</span>
          {comment.isEdited && <span className="comment-edited"> (edited)</span>}
        </div>
        <div className="comment-body">{comment.body}</div>
        <div className="comment-actions">
          <button className="btn-link" onClick={() => setReplying((r) => !r)}>
            {replying ? 'Cancel' : 'Reply'}
          </button>
        </div>

        {replying && (
          <form className="reply-form" onSubmit={submitReply}>
            <textarea
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder="Write a reply…"
              rows={2}
              required
            />
            {isStaff && (
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={replyInternal}
                  onChange={(e) => setReplyInternal(e.target.checked)}
                />
                Internal note (hidden from customer)
              </label>
            )}
            <button type="submit" className="btn btn-sm btn-primary">Post Reply</button>
          </form>
        )}
      </div>

      {comment.replies && comment.replies.length > 0 && (
        <div className="comment-replies">
          {comment.replies.map((reply) => (
            <CommentThread key={reply._id} comment={reply} onReply={onReply} isStaff={isStaff} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}
