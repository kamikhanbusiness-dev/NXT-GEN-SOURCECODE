/**
 * Rich text (TipTap). The toolbar offers exactly what the API's sanitiser keeps
 * (p, h2–h4, bold, italic, underline, strike, links, lists, quote, code, rule), so nothing
 * an editor types is silently stripped on save.
 */
import * as React from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { FieldShell } from './fields';

const LINK_RE = /^(\/(?!\/)\S*|#[\w-]+|https?:\/\/\S+|tel:\S+|mailto:\S+|\{phoneHref\})$/;

function Tool({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40 [&_svg]:size-[15px]',
        active && 'bg-secondary text-secondary-foreground hover:bg-secondary',
      )}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor, onLink }: { editor: Editor; onLink: () => void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      link: e.isActive('link'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();
  const Sep = () => <span className="mx-1 h-4 w-px bg-border" aria-hidden />;
  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 px-1.5 py-1"
    >
      <Tool label="Heading" active={s.h2} onClick={() => c().toggleHeading({ level: 2 }).run()}>
        <Heading2 />
      </Tool>
      <Tool label="Subheading" active={s.h3} onClick={() => c().toggleHeading({ level: 3 }).run()}>
        <Heading3 />
      </Tool>
      <Sep />
      <Tool label="Bold (⌘B)" active={s.bold} onClick={() => c().toggleBold().run()}>
        <Bold />
      </Tool>
      <Tool label="Italic (⌘I)" active={s.italic} onClick={() => c().toggleItalic().run()}>
        <Italic />
      </Tool>
      <Tool label="Underline (⌘U)" active={s.underline} onClick={() => c().toggleUnderline().run()}>
        <Underline />
      </Tool>
      <Tool label="Strikethrough" active={s.strike} onClick={() => c().toggleStrike().run()}>
        <Strikethrough />
      </Tool>
      <Sep />
      <Tool label="Bulleted list" active={s.bullet} onClick={() => c().toggleBulletList().run()}>
        <List />
      </Tool>
      <Tool label="Numbered list" active={s.ordered} onClick={() => c().toggleOrderedList().run()}>
        <ListOrdered />
      </Tool>
      <Tool label="Quote" active={s.quote} onClick={() => c().toggleBlockquote().run()}>
        <Quote />
      </Tool>
      <Tool label="Inline code" active={s.code} onClick={() => c().toggleCode().run()}>
        <Code />
      </Tool>
      <Tool label="Divider" onClick={() => c().setHorizontalRule().run()}>
        <Minus />
      </Tool>
      <Sep />
      <Tool label={s.link ? 'Edit link (⌘K)' : 'Add link (⌘K)'} active={s.link} onClick={onLink}>
        <Link2 />
      </Tool>
      {s.link && (
        <Tool label="Remove link" onClick={() => c().extendMarkRange('link').unsetLink().run()}>
          <Link2Off />
        </Tool>
      )}
      <span className="ml-auto flex items-center gap-0.5">
        <Tool label="Undo" disabled={!s.canUndo} onClick={() => c().undo().run()}>
          <Undo2 />
        </Tool>
        <Tool label="Redo" disabled={!s.canRedo} onClick={() => c().redo().run()}>
          <Redo2 />
        </Tool>
      </span>
    </div>
  );
}

export function RichTextEditor({
  value,
  onChange,
  label,
  hint,
  error,
  placeholder = 'Start writing…',
  minHeight = 140,
  className,
}: {
  value: string;
  onChange: (html: string) => void;
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  placeholder?: string;
  minHeight?: number;
  className?: string;
}) {
  const id = React.useId();
  const [linkOpen, setLinkOpen] = React.useState(false);
  const [href, setHref] = React.useState('');
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: null, target: null } },
      }),
    ],
    content: value || '',
    editorProps: {
      attributes: {
        id,
        class: 'tiptap prose-admin px-3.5 py-3',
        style: `min-height:${minHeight}px`,
        'aria-label': typeof label === 'string' ? label : 'Rich text',
        'aria-multiline': 'true',
        'data-placeholder': placeholder,
      },
      handleKeyDown: (_v, e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          e.stopPropagation();
          openLink();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
  });

  // Follow external value changes (restore revision, discard draft) without fighting typing.
  React.useEffect(() => {
    if (!editor) return;
    const current = editor.isEmpty ? '' : editor.getHTML();
    if ((value || '') !== current) editor.commands.setContent(value || '', { emitUpdate: false });
  }, [value, editor]);

  React.useEffect(() => {
    if (!editor) return;
    const el = editor.view.dom as HTMLElement;
    const update = () => el.classList.toggle('is-editor-empty', editor.isEmpty);
    update();
    editor.on('update', update);
    return () => void editor.off('update', update);
  }, [editor]);

  function openLink() {
    if (!editor) return;
    setHref((editor.getAttributes('link').href as string) ?? '');
    setLinkOpen(true);
  }
  const applyLink = () => {
    if (!editor) return;
    const v = href.trim();
    if (!v) editor.chain().focus().extendMarkRange('link').unsetLink().run();
    else if (LINK_RE.test(v)) editor.chain().focus().extendMarkRange('link').setLink({ href: v }).run();
    else return;
    setLinkOpen(false);
  };

  const words = editor ? editor.getText().split(/\s+/).filter(Boolean).length : 0;

  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className}>
      <div
        className={cn(
          'overflow-hidden rounded-lg border border-input bg-card shadow-card transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20',
          error && 'border-destructive',
        )}
      >
        {editor && <Toolbar editor={editor} onLink={openLink} />}
        {linkOpen && (
          <div className="flex items-center gap-2 border-b bg-secondary/40 px-2.5 py-2">
            <input
              autoFocus
              value={href}
              onChange={(e) => setHref(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyLink();
                } else if (e.key === 'Escape') setLinkOpen(false);
              }}
              placeholder="/contact, https://…, tel:… or {phoneHref}"
              aria-label="Link address"
              aria-invalid={!!href.trim() && !LINK_RE.test(href.trim())}
              className="h-8 flex-1 rounded-md border border-input bg-card px-2.5 font-mono text-[12.5px] outline-none focus:border-ring aria-[invalid=true]:border-destructive"
            />
            <button
              type="button"
              onClick={applyLink}
              className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
            >
              {href.trim() ? 'Apply' : 'Remove'}
            </button>
            <button
              type="button"
              onClick={() => setLinkOpen(false)}
              className="h-8 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent"
            >
              Cancel
            </button>
          </div>
        )}
        <EditorContent editor={editor} />
        <div className="flex justify-end border-t bg-muted/30 px-3 py-1 text-[11px] text-muted-foreground tabular-nums">
          {words} {words === 1 ? 'word' : 'words'}
        </div>
      </div>
    </FieldShell>
  );
}
