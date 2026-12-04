import { MathTex } from './MathTex';

export function TheoryReference() {
  const concepts = [
    {
      num: '01',
      title: 'Two Axioms of Linearity',
      formula: 'T(c\\mathbf{u} + \\mathbf{v}) = cT(\\mathbf{u}) + T(\\mathbf{v})',
      body: 'Linear transformations preserve the origin (T(0) = 0), keep grid lines straight and parallel, and remain evenly spaced.',
    },
    {
      num: '02',
      title: 'Columns Are Basis Images',
      formula: '[T] = \\begin{bmatrix} T(\\mathbf{e}_1) & T(\\mathbf{e}_2) & \\cdots & T(\\mathbf{e}_n) \\end{bmatrix}',
      body: 'Once you know where the standard unit vectors î, ĵ, and k̂ land, every vector in space is determined by linear combination.',
    },
    {
      num: '03',
      title: 'Rank-Nullity Conservation',
      formula: '\\operatorname{rank}(T) + \\operatorname{nullity}(T) = \\dim(\\text{domain})',
      body: 'Dimensions collapsed into the zero vector (kernel) plus dimensions surviving in the image always equal the input space dimension.',
    },
    {
      num: '04',
      title: 'Determinant & Eigenvectors',
      formula: 'T(\\mathbf{v}) = \\lambda \\mathbf{v}, \\quad \\text{Area Scale} = |\\det(A)|',
      body: 'The determinant measures signed area/volume scaling, while eigenvectors mark directions that only stretch without rotating.',
    },
  ];

  return (
    <section id="theory" className="space-y-5">
      <div>
        <h3 className="font-display text-2xl font-semibold text-slate-900">
          Core Geometric &amp; Algebraic Principles
        </h3>
        <p className="text-sm text-slate-600 mt-0.5">
          Key identities connecting the step-by-step algebraic derivation with the interactive canvas.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {concepts.map((c) => (
          <div
            key={c.num}
            className="studio-surface rounded-2xl p-5 flex flex-col gap-3"
          >
            <div className="text-xs font-semibold text-sky-800">
              {c.num}. {c.title}
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 overflow-x-auto text-center">
              <MathTex tex={c.formula} />
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{c.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
