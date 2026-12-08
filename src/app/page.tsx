import { ACADEMIC_INTEGRITY_PLEDGE, BRAND_NAME, SKILL_TAGS } from "@/lib/skills";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-14">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
          RMUTP Computer Science Peer Community
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          {BRAND_NAME}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-slate-600">
          แพลตฟอร์มแลกเปลี่ยนทักษะและจับคู่พี่สอนน้องสำหรับนักศึกษาวิทยาการคอมพิวเตอร์ มทร.พระนคร
          (Peer Skill Exchange &amp; Mentoring)
        </p>

        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong className="font-semibold">Academic Integrity Rule:</strong>{" "}
          {ACADEMIC_INTEGRITY_PLEDGE}
        </div>

        <div className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Standardized Skill Taxonomy ({SKILL_TAGS.length} Tags)
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SKILL_TAGS.map((tag) => (
              <div
                key={tag.slug}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="text-sm font-semibold text-slate-900">
                  {tag.name}
                </div>
                <div className="mt-0.5 text-xs text-slate-600">{tag.nameTh}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
