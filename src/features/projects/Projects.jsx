import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Boxes, Mail, PencilRuler } from 'lucide-react';
import { published, filterProjects, emailLink, itemRef } from './model';
import { siteInfo } from '../../data/siteInfo';
import './projects.css';

function ProjectImage({ src }) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <img
      className="aspect-[4/3] w-full rounded-xl bg-slate-50 object-contain"
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
    />
  ) : (
    <div className="flex aspect-[4/3] flex-col items-center justify-center gap-3 rounded-xl bg-blue-50 text-sm text-slate-600">
      <Boxes aria-hidden="true" />
      Image unavailable
    </div>
  );
}

function Price({ project }) {
  return (
    <p className="mt-3 flex flex-wrap items-center gap-3 text-sm">
      <strong className="text-base">
        {project.priceINR == null
          ? 'Price on enquiry'
          : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
              project.priceINR,
            )}
      </strong>
      <span>{project.availability || 'Confirm availability'}</span>
    </p>
  );
}

function Detail({ project }) {
  useEffect(() => {
    document.title = (project?.title || 'Project not found') + ' | Hashan Projects';
    document.querySelector('meta[name="description"]').content =
      project?.description ||
      'Contact Hashan Projects about project specifications, pricing and availability.';
  }, [project]);
  if (!project)
    return (
      <div className="project-panel">
        <h1>Project not found</h1>
        <p className="my-5">This listing may have moved or is no longer published.</p>
        <Link className="project-link" to="/projects">
          Browse projects
        </Link>
      </div>
    );
  const line = itemRef('project', project);
  const email = emailLink(
    'Project enquiry: ' + line.name,
    'Please confirm the price, availability and deliverables for ' +
      line.name +
      ' (project ID ' +
      line.id +
      ').',
  );
  return (
    <>
      <Link to="/projects" className="project-link">
        ← All projects
      </Link>
      <div className="project-panel mt-5 grid items-start gap-8 md:grid-cols-2">
        <div className="grid gap-4">
          {(project.images.length ? project.images : [null]).map((src, i) => (
            <ProjectImage key={i} src={src} />
          ))}
        </div>
        <div>
          <p className="project-eyebrow">{project.category || 'Ready-made project'}</p>
          <h1>{project.title}</h1>
          {project.field && <p>{project.field}</p>}
          <Price project={project} />
          <p className="my-5">{project.description || 'Contact us for the full description.'}</p>
          <a className="project-btn" href={email}>
            <Mail size={17} /> Enquire by email
          </a>
          <p className="mt-2 text-sm text-slate-600">{siteInfo.email}</p>
          {Object.entries({
            objectives: 'Objectives',
            features: 'Features',
            applications: 'Applications',
            components: 'Included components',
            deliverables: 'Deliverables',
          }).map(
            ([key, label]) =>
              project[key].length > 0 && (
                <section key={key} className="mt-5">
                  <h2>{label}</h2>
                  <ul className="list-disc pl-5">
                    {project[key].map((entry, i) => (
                      <li key={i}>{entry}</li>
                    ))}
                  </ul>
                </section>
              ),
          )}
          {(!project.components.length || !project.deliverables.length) && (
            <p className="mt-5 text-sm text-slate-600">Ask us to confirm exactly what is included.</p>
          )}
        </div>
      </div>
    </>
  );
}

function Browse({ projects }) {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const categories = [...new Set(projects.map((p) => p.category).filter(Boolean))].sort();
  const category = categories.includes(params.get('category')) ? params.get('category') : '';
  const fields = [...new Set(projects.map((p) => p.field).filter(Boolean))].sort();
  const applications = [...new Set(projects.flatMap((p) => p.applications))].sort();
  const field = fields.includes(params.get('field')) ? params.get('field') : '';
  const application = applications.includes(params.get('application')) ? params.get('application') : '';
  const results = filterProjects(projects, query, category, field, application);
  function change(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="project-eyebrow">Project catalogue</p>
          <h1>Ready-made projects</h1>
        </div>
        <Link to="/projects/custom" className="project-btn">
          <PencilRuler size={18} />
          Request a custom project
        </Link>
      </div>
      {projects.length > 0 && (
        <div className="mb-4 mt-8 grid gap-4 sm:grid-cols-[2fr_1fr]">
          <label>
            Search projects
            <input type="search" value={query} onChange={(e) => change('q', e.target.value)} />
          </label>
          <label>
            Category
            <select value={category} onChange={(e) => change('category', e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {fields.length > 0 && (
            <label>
              Engineering field
              <select value={field} onChange={(e) => change('field', e.target.value)}>
                <option value="">All fields</option>
                {fields.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
          {applications.length > 0 && (
            <label>
              Application
              <select value={application} onChange={(e) => change('application', e.target.value)}>
                <option value="">All applications</option>
                {applications.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {!results.length ? (
        <div className="project-panel mt-8 text-center">
          <Boxes size={38} className="mx-auto mb-4 text-electric-700" aria-hidden="true" />
          {projects.length ? (
            <>
              <h2 role="status">No matching projects</h2>
              <button className="project-link mt-4" onClick={() => setParams({})}>
                Clear search and filters
              </button>
            </>
          ) : (
            <>
              <h2>No ready-made projects are listed yet</h2>
              <p className="mx-auto my-4 max-w-lg text-slate-600">
                Looking for a complete build? Ask us what’s available or describe what you need in a
                custom request.
              </p>
              <a
                className="project-link"
                href={emailLink(
                  'Ready-made project enquiry',
                  'Could you share current ready-made projects, prices and availability?',
                )}
              >
                Ask about availability <ArrowRight size={16} />
              </a>
            </>
          )}
        </div>
      ) : (
        <>
          <p role="status">
            {results.length} {results.length === 1 ? 'project' : 'projects'}
          </p>
          <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {results.map((p) => (
              <Link
                key={p.id}
                to={'/projects/' + p.slug}
                className="project-panel transition hover:border-blue-500"
              >
                <ProjectImage src={p.images[0]} />
                <p className="project-eyebrow mt-5">{p.category}</p>
                <h2>{p.title}</h2>
                <Price project={p} />
                <span className="project-link mt-5">View project →</span>
              </Link>
            ))}
          </div>
        </>
      )}
      <p className="mt-8">
        Building it yourself?{' '}
        <Link to="/products" className="project-link">
          Browse components
        </Link>
      </p>
    </>
  );
}

export default function Projects() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const [attempt, retry] = useState(0);
  const [items, setItems] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    setItems(null);
    fetch('/projects.json', { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) })
      .then((res) => {
        if (!res.ok) throw Error();
        return res.json();
      })
      .then(published)
      .then(setItems)
      .catch(() => {
        if (!controller.signal.aborted) setItems(false);
      });
    return () => controller.abort();
  }, [attempt]);
  if (!slug && params.get('mode') === 'custom') return <Navigate replace to="/projects/custom" />;
  return (
    <div className="project-area">
      <div className="mx-auto max-w-6xl">
        {items === null ? (
          <p role="status">Loading projects…</p>
        ) : items === false ? (
          <div className="project-panel">
            <h1>Projects</h1>
            <p role="alert">We couldn’t load the project catalogue.</p>
            <button className="project-link mt-4" onClick={() => retry(attempt + 1)}>
              Try again
            </button>
            <Link to="/projects/custom" className="project-link ml-5">
              Request a custom project
            </Link>
          </div>
        ) : slug ? (
          <Detail project={items.find((p) => p.slug === slug)} />
        ) : (
          <Browse projects={items} />
        )}
      </div>
    </div>
  );
}
