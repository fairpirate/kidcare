import React from 'react';
import ReactMarkdown from 'react-markdown';

export const AIResponse: React.FC<{ text: string }> = ({ text }) => (
  <div className="kc-ai-response">
    <ReactMarkdown
      skipHtml
      disallowedElements={['img']}
      components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}
    >
      {text}
    </ReactMarkdown>
  </div>
);
