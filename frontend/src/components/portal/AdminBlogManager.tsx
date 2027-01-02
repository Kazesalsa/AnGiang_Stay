"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  Bold,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Heading2,
  Heading3,
  Home,
  ImagePlus,
  Italic,
  Link2,
  List,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Quote,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { BlogContentRenderer } from "@/components/blog/BlogContentRenderer";
import { Field, safeImageUrl, SegTabs } from "@/components/portal/PortalKit";
import { api } from "@/lib/api";
import { formatDateTimeVi, formatVnd } from "@/lib/format";
import { getBlogImage, handleImageFallback } from "@/lib/media";
import type { BlogPost, HomestaySummary, ZoneCode } from "@/types/api";

const MAX_TAGS = 5;
const ZONE_KEYWORDS: { code: ZoneCode; keywords: string[] }[] = [
  { code: "CHAU_DOC", keywords: ["châu đốc", "chau doc", "miếu bà", "vía bà", "núi sam"] },
  { code: "TINH_BIEN", keywords: ["tịnh biên", "tinh bien", "trà sư", "tra su", "núi cấm", "nui cam"] },
  { code: "TRI_TON", keywords: ["tri tôn", "tri ton", "tà pạ", "ta pa", "thốt nốt", "ô thum"] },
  { code: "LONG_XUYEN", keywords: ["long xuyên", "long xuyen", "chợ nổi", "cù lao ông hổ"] },
];

const EMPTY_FORM = {
  title: "",
  slug: "",
  metaDesc: "",
  content: "",
  coverImageUrl: "",
  isPublished: true,
  ids: [] as number[],
};

const INPUT_BASE =
  "w-full rounded-xl border border-black/15 px-3.5 py-2.5 focus:outline-none focus:border-[#1c3d31] bg-white";
const TB_BTN =
  "px-2 py-1.5 rounded-lg border border-black/10 bg-white hover:bg-[#1c3d31] hover:text-[#f0d870] text-[#1c3d31] text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50";

export function AdminBlogManager({
  approved,
  busy,
  runAction,
}: {
  approved: HomestaySummary[];
  busy: string | null;
  runAction: <T>(key: string, fn: () => Promise<T>, ok: string, fail: string) => Promise<boolean>;
}) {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [filterVis, setFilterVis] = useState<"ALL" | "VISIBLE" | "HIDDEN">("ALL");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [previewMode, setPreviewMode] = useState(false);
  const [tagSearch, setTagSearch] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingInline, setUploadingInline] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const contentRef = useRef<HTMLTextAreaElement | null>(null);
  const coverFileRef = useRef<HTMLInputElement | null>(null);
  const inlineFileRef = useRef<HTMLInputElement | null>(null);
  const formTopRef = useRef<HTMLFormElement | null>(null);

  const loadPosts = useCallback(async () => {
    setListLoading(true);
    try {
      const res = await api.admin.blogs({
        keyword: search.trim() || undefined,
        published: filterVis === "VISIBLE" ? true : filterVis === "HIDDEN" ? false : undefined,
        page: 0,
        size: 50,
      });
      setPosts(res.content);
    } catch {
      setPosts([]);
    } finally {
      setListLoading(false);
    }
  }, [search, filterVis]);

  useEffect(() => {
    const t = setTimeout(() => void loadPosts(), 220);
    return () => clearTimeout(t);
  }, [loadPosts]);

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setTagSearch("");
    setPreviewMode(false);
    setUploadErr(null);
  };

  const startEdit = async (post: BlogPost) => {
    setUploadErr(null);
    setPreviewMode(false);
    try {
      const full = await api.admin.blogDetail(post.id);
      setEditingId(full.id);
      setForm({
        title: full.title,
        slug: full.slug,
        metaDesc: full.metaDesc,
        content: full.content,
        coverImageUrl: full.coverImageUrl ?? "",
        isPublished: full.isPublished !== false,
        ids: (full.recommendedHomestays ?? []).map((h) => h.id),
      });
    } catch {
      setEditingId(post.id);
      setForm({
        title: post.title,
        slug: post.slug,
        metaDesc: post.metaDesc,
        content: post.content,
        coverImageUrl: post.coverImageUrl ?? "",
        isPublished: post.isPublished !== false,
        ids: (post.recommendedHomestays ?? []).map((h) => h.id),
      });
    }
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const insertAtCursor = (before: string, after = "", placeholder = "") => {
    const el = contentRef.current;
    if (!el) {
      setForm((p) => ({ ...p, content: `${p.content}${before}${placeholder}${after}` }));
      return;
    }
    const start = el.selectionStart ?? form.content.length;
    const end = el.selectionEnd ?? form.content.length;
    const selected = form.content.slice(start, end) || placeholder;
    const next = form.content.slice(0, start) + before + selected + after + form.content.slice(end);
    setForm((p) => ({ ...p, content: next }));
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + before.length + selected.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingCover(true);
    setUploadErr(null);
    try {
      const res = await api.admin.uploadImage(file);
      setForm((p) => ({ ...p, coverImageUrl: res.url }));
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : "Tải ảnh bìa thất bại.");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleInlineUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingInline(true);
    setUploadErr(null);
    try {
      const res = await api.admin.uploadImage(file);
      const alt = file.name.replace(/\.[^.]+$/, "").replace(/[[\]()]/g, "").slice(0, 60) || "Ảnh minh họa";
      insertAtCursor(`\n![${alt}](${res.url})\n`, "", "");
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : "Tải ảnh nội dung thất bại.");
    } finally {
      setUploadingInline(false);
    }
  };

  const suggestedZone = useMemo(() => {
    const text = `${form.title} ${form.metaDesc}`.toLowerCase();
    return ZONE_KEYWORDS.find((z) => z.keywords.some((kw) => text.includes(kw)))?.code ?? null;
  }, [form.title, form.metaDesc]);

  const tagChoices = useMemo(() => {
    const q = tagSearch.trim().toLowerCase();
    const list = q
      ? approved.filter(
          (h) => h.name.toLowerCase().includes(q) || h.zoneName.toLowerCase().includes(q),
        )
      : approved;
    return suggestedZone
      ? [...list].sort(
          (a, b) => Number(a.zoneCode !== suggestedZone) - Number(b.zoneCode !== suggestedZone),
        )
      : list;
  }, [approved, tagSearch, suggestedZone]);

  const selectedTags = form.ids
    .map((id) => approved.find((h) => h.id === id))
    .filter((h): h is HomestaySummary => !!h);

  const toggleTag = (id: number) =>
    setForm((p) =>
      p.ids.includes(id)
        ? { ...p, ids: p.ids.filter((x) => x !== id) }
        : p.ids.length >= MAX_TAGS
          ? p
          : { ...p, ids: [...p.ids, id] },
    );

  const submitBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim() || undefined,
      metaDesc: form.metaDesc.trim(),
      content: form.content.trim(),
      coverImageUrl: form.coverImageUrl.trim(),
      isPublished: form.isPublished,
      recommendedHomestayIds: form.ids,
    };
    const ok = await runAction(
      "blog-save",
      () => (editingId ? api.admin.updateBlog(editingId, payload) : api.admin.createBlog(payload)),
      editingId ? "Đã cập nhật bài viết cẩm nang." : "Đã xuất bản bài cẩm nang mới.",
      editingId ? "Cập nhật bài viết thất bại." : "Đăng bài viết thất bại.",
    );
    if (ok) {
      resetForm();
      await loadPosts();
    }
  };

  const toggleVisibility = async (p: BlogPost) => {
    const next = !(p.isPublished !== false);
    const ok = await runAction(
      `blog-vis-${p.id}`,
      () => api.admin.setBlogVisibility(p.id, next),
      next ? `Đã hiển thị công khai "${p.title}".` : `Đã ẩn bài viết "${p.title}".`,
      "Không thể đổi trạng thái hiển thị.",
    );
    if (ok) {
      await loadPosts();
      if (editingId === p.id) setForm((f) => ({ ...f, isPublished: next }));
    }
  };

  const deletePost = async (p: BlogPost) => {
    if (!window.confirm(`Xóa vĩnh viễn bài viết "${p.title}"?`)) return;
    const ok = await runAction(
      `blog-del-${p.id}`,
      () => api.admin.deleteBlog(p.id),
      `Đã xóa bài viết "${p.title}".`,
      "Không thể xóa bài viết.",
    );
    if (ok) {
      if (editingId === p.id) resetForm();
      await loadPosts();
    }
  };

  const safeCover = safeImageUrl(form.coverImageUrl);

  return (
    <div className="space-y-6">
      {/* Form soạn thảo / chỉnh sửa */}
      <form
        ref={formTopRef}
        onSubmit={submitBlog}
        className="bg-white rounded-2xl p-6 border border-black/10 space-y-4 scroll-mt-24"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-black/5">
          <h2 className="text-base font-bold text-[#1c3d31]">
            {editingId ? `Chỉnh sửa bài viết #${editingId}` : "Đăng Bài Cẩm Nang Du Lịch"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 rounded-full border border-black/15 text-xs font-semibold text-[#374151] hover:bg-[#f4efeb] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Soạn bài mới
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Tiêu đề bài viết" className="text-xs">
            <input
              required
              placeholder="VD: Kinh nghiệm đi Rừng Tràm Trà Sư mùa nước nổi..."
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={`${INPUT_BASE} text-sm`}
            />
          </Field>
          <Field label="Đường dẫn URL (slug, để trống tự tạo)" className="text-xs">
            <input
              placeholder="vd-kinh-nghiem-di-tra-su"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className={`${INPUT_BASE} text-xs font-mono`}
            />
          </Field>
        </div>

        <Field label={`Mô tả tóm tắt SEO (${form.metaDesc.length}/300)`} className="text-xs">
          <input
            required
            maxLength={300}
            placeholder="Tóm tắt ngắn gọn nội dung chính của bài cẩm nang..."
            value={form.metaDesc}
            onChange={(e) => setForm({ ...form, metaDesc: e.target.value })}
            className={`${INPUT_BASE} text-xs`}
          />
        </Field>

        {/* Ảnh bìa + upload */}
        <div className="rounded-xl border border-black/10 bg-[#faf8f5] p-3.5 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#1c3d31]">Ảnh bìa bài viết</span>
            <div className="flex items-center gap-2">
              <input
                ref={coverFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleCoverUpload}
              />
              <button
                type="button"
                disabled={uploadingCover}
                onClick={() => coverFileRef.current?.click()}
                className={TB_BTN}
              >
                {uploadingCover ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{uploadingCover ? "Đang tải..." : "Tải ảnh bìa (≤5MB)"}</span>
              </button>
              {form.coverImageUrl && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, coverImageUrl: "" }))}
                  className="px-2 py-1 rounded-lg text-rose-700 hover:bg-rose-100 font-semibold cursor-pointer"
                >
                  Xóa ảnh
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 items-start">
            <input
              type="text"
              placeholder="Hoặc dán URL ảnh (https://... hoặc /uploads/blogs/...)"
              value={form.coverImageUrl}
              onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
              className="flex-1 w-full rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs focus:outline-none focus:border-[#1c3d31]"
            />
            {safeCover && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={safeCover}
                alt="Xem trước ảnh bìa"
                onError={handleImageFallback}
                className="w-28 h-16 rounded-lg object-cover border border-black/10 shrink-0"
              />
            )}
          </div>
        </div>

        {/* Trình soạn thảo định dạng + xem trước */}
        <div className="space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#1c3d31]">Nội dung chi tiết (hỗ trợ định dạng)</span>
            <div className="inline-flex rounded-lg border border-black/10 bg-[#faf8f5] p-0.5">
              <button
                type="button"
                onClick={() => setPreviewMode(false)}
                className={clsx(
                  "px-2.5 py-1 rounded-md font-semibold cursor-pointer",
                  !previewMode ? "bg-[#1c3d31] text-[#f0d870]" : "text-[#4b5563]",
                )}
              >
                Soạn thảo
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode(true)}
                className={clsx(
                  "px-2.5 py-1 rounded-md font-semibold cursor-pointer",
                  previewMode ? "bg-[#1c3d31] text-[#f0d870]" : "text-[#4b5563]",
                )}
              >
                Xem trước
              </button>
            </div>
          </div>

          {!previewMode && (
            <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-t-xl border border-b-0 border-black/15 bg-[#faf8f5]">
              <button
                type="button"
                title="Tiêu đề H2"
                onClick={() => insertAtCursor("\n## ", "\n", "Tiêu đề mục")}
                className={TB_BTN}
              >
                <Heading2 className="w-3.5 h-3.5" /> H2
              </button>
              <button
                type="button"
                title="Tiêu đề H3"
                onClick={() => insertAtCursor("\n### ", "\n", "Tiêu đề phụ")}
                className={TB_BTN}
              >
                <Heading3 className="w-3.5 h-3.5" /> H3
              </button>
              <button
                type="button"
                title="In đậm"
                onClick={() => insertAtCursor("**", "**", "in đậm")}
                className={TB_BTN}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="In nghiêng"
                onClick={() => insertAtCursor("*", "*", "in nghiêng")}
                className={TB_BTN}
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Danh sách gạch đầu dòng"
                onClick={() => insertAtCursor("\n- ", "\n", "Ý chính")}
                className={TB_BTN}
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Trích dẫn"
                onClick={() => insertAtCursor("\n> ", "\n", "Lưu ý hay")}
                className={TB_BTN}
              >
                <Quote className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Chèn liên kết"
                onClick={() => insertAtCursor("[", "](https://)", "Xem thêm")}
                className={TB_BTN}
              >
                <Link2 className="w-3.5 h-3.5" />
              </button>
              <input
                ref={inlineFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleInlineUpload}
              />
              <button
                type="button"
                disabled={uploadingInline}
                onClick={() => inlineFileRef.current?.click()}
                className={TB_BTN}
              >
                {uploadingInline ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                <span>{uploadingInline ? "Đang tải..." : "Chèn ảnh"}</span>
              </button>
            </div>
          )}

          {uploadErr && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {uploadErr}
            </div>
          )}

          {previewMode ? (
            <div className="min-h-[220px] rounded-xl border border-black/15 bg-white p-4">
              {form.content.trim() ? (
                <BlogContentRenderer content={form.content} />
              ) : (
                <p className="text-xs text-[#6b7280] italic">Chưa có nội dung để xem trước.</p>
              )}
            </div>
          ) : (
            <textarea
              ref={contentRef}
              required
              rows={9}
              placeholder="Chia sẻ lịch trình, ẩm thực và kinh nghiệm khám phá An Giang... (hỗ trợ ## Tiêu đề, **đậm**, *nghiêng*, - danh sách, > trích dẫn, chèn ảnh trực tiếp)"
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full rounded-b-xl border border-black/15 p-3.5 text-sm font-mono focus:outline-none focus:border-[#1c3d31]"
            />
          )}
        </div>

        {/* Gắn thẻ Homestay */}
        <div className="rounded-xl border border-black/10 bg-[#faf8f5] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#1c3d31] flex items-center gap-1.5">
              <Home className="w-3.5 h-3.5 text-[#d4af37]" /> Gắn thẻ Homestay gợi ý trong bài viết
            </span>
            <span className="text-xs font-semibold text-[#6b7280] tabular-nums">
              Đã chọn {form.ids.length}/{MAX_TAGS}
            </span>
          </div>
          {selectedTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedTags.map((hs) => (
                <span
                  key={hs.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1c3d31] text-[#f0d870] text-xs font-medium"
                >
                  <span className="truncate max-w-[190px]">{hs.name}</span>
                  <button
                    type="button"
                    onClick={() => toggleTag(hs.id)}
                    aria-label={`Bỏ chọn ${hs.name}`}
                    className="hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tagSearch}
              onChange={(e) => setTagSearch(e.target.value)}
              placeholder="Tìm Homestay đã duyệt theo tên hoặc phân khu..."
              className="w-full rounded-lg border border-black/15 bg-white pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#1c3d31]"
            />
          </div>
          <div className="max-h-44 overflow-y-auto divide-y divide-black/5 rounded-lg border border-black/10 bg-white">
            {tagChoices.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#6b7280]">
                Không tìm thấy Homestay đã duyệt nào phù hợp.
              </div>
            ) : (
              tagChoices.map((hs) => {
                const on = form.ids.includes(hs.id);
                return (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => toggleTag(hs.id)}
                    disabled={!on && form.ids.length >= MAX_TAGS}
                    className="w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-[#f4efeb]/70 cursor-pointer disabled:opacity-45"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1c3d31] truncate flex items-center gap-1.5">
                        <span className="truncate">{hs.name}</span>
                        {hs.zoneCode === suggestedZone && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#d4af37]/20 text-[#8a6a0a] text-[10px] font-bold">
                            Cùng khu vực
                          </span>
                        )}
                      </div>
                      <div className="text-[#6b7280] flex items-center gap-2 mt-0.5 tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="w-3 h-3 text-[#d4af37]" />
                          {hs.zoneName}
                        </span>
                        {hs.minBasePrice != null && hs.minBasePrice > 0 && (
                          <span>· Từ {formatVnd(hs.minBasePrice)}/đêm</span>
                        )}
                      </div>
                    </div>
                    <span
                      className={clsx(
                        "w-5 h-5 rounded-md border flex items-center justify-center shrink-0",
                        on
                          ? "bg-[#1c3d31] border-[#1c3d31] text-[#f0d870]"
                          : "border-black/20 bg-white",
                      )}
                    >
                      {on && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1c3d31] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
              className="rounded border-black/25 text-[#1c3d31] focus:ring-[#1c3d31]"
            />
            <span>Hiển thị công khai trên trang Cẩm nang</span>
          </label>
          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 rounded-full border border-black/15 text-xs font-semibold text-[#374151] hover:bg-[#f4efeb] cursor-pointer"
              >
                Hủy sửa
              </button>
            )}
            <button
              type="submit"
              disabled={busy === "blog-save"}
              className="ag-btn-forest px-6 py-2.5 text-xs cursor-pointer disabled:opacity-60"
            >
              {busy === "blog-save"
                ? "Đang lưu..."
                : editingId
                  ? "Lưu thay đổi"
                  : "Xuất bản bài viết"}
            </button>
          </div>
        </div>
      </form>

      {/* Danh sách bài viết hiện có */}
      <div className="bg-white rounded-2xl p-5 border border-black/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#1c3d31]">
            Danh sách bài viết Cẩm nang ({posts.length})
          </h3>
          <SegTabs
            options={[
              { key: "ALL", label: "Tất cả" },
              { key: "VISIBLE", label: "Đang hiển thị" },
              { key: "HIDDEN", label: "Đang ẩn" },
            ]}
            value={filterVis}
            onChange={(k) => setFilterVis(k as "ALL" | "VISIBLE" | "HIDDEN")}
          />
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm bài viết theo tiêu đề, mô tả hoặc slug..."
            className="w-full rounded-xl border border-black/15 bg-white pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#1c3d31]"
          />
        </div>

        {listLoading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#6b7280]">
            <Loader2 className="w-4 h-4 animate-spin" /> Đang tải danh sách bài viết...
          </div>
        ) : posts.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#6b7280]">Chưa có bài viết nào khớp bộ lọc.</p>
        ) : (
          <div className="divide-y divide-black/5 rounded-xl border border-black/10 overflow-hidden">
            {posts.map((p) => {
              const published = p.isPublished !== false;
              const thumb = safeImageUrl(p.coverImageUrl) || getBlogImage(p.slug, p.title);
              return (
                <div
                  key={p.id}
                  className={clsx(
                    "p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3",
                    editingId === p.id ? "bg-amber-50/60" : "hover:bg-[#faf8f5]",
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumb}
                      alt={p.title}
                      loading="lazy"
                      onError={handleImageFallback}
                      className="w-20 h-14 rounded-lg object-cover border border-black/10 shrink-0"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#1c3d31] truncate max-w-[340px]">
                          {p.title}
                        </span>
                        <span
                          className={clsx(
                            "px-2 py-0.5 rounded-full text-[10px] font-bold",
                            published
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-stone-200 text-stone-700",
                          )}
                        >
                          {published ? "Đang hiển thị" : "Đang ẩn"}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#6b7280] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                        <span className="font-mono truncate max-w-[240px]">/blog/{p.slug}</span>
                        <span>· {p.viewCount} lượt xem</span>
                        <span>· {p.recommendedHomestays?.length ?? 0} Homestay</span>
                        {p.updatedAt && <span>· {formatDateTimeVi(p.updatedAt)}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    {published && (
                      <Link
                        href={`/blog/${p.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg border border-black/10 text-xs font-semibold text-[#1c3d31] hover:bg-white inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Xem
                      </Link>
                    )}
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => startEdit(p)}
                      className="px-2.5 py-1.5 rounded-lg border border-black/10 text-xs font-semibold text-[#1c3d31] hover:bg-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Sửa
                    </button>
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => toggleVisibility(p)}
                      className="px-2.5 py-1.5 rounded-lg border border-black/10 text-xs font-semibold text-[#374151] hover:bg-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {published ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5 text-amber-700" /> Ẩn
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 text-emerald-700" /> Hiện
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`Xóa ${p.title}`}
                      disabled={!!busy}
                      onClick={() => deletePost(p)}
                      className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
