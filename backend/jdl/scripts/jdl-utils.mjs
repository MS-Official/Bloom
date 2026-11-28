import fs from 'node:fs';
import path from 'node:path';

export function toKebabCase(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

export function pluralizeKebab(entityName) {
  const kebab = toKebabCase(entityName);
  if (kebab.endsWith('y') && !/[aeiou]y$/.test(kebab)) {
    return `${kebab.slice(0, -1)}ies`;
  }
  if (kebab.endsWith('s') || kebab.endsWith('x') || kebab.endsWith('ch') || kebab.endsWith('sh')) {
    return `${kebab}es`;
  }
  return `${kebab}s`;
}

export function crudforgeNaivePlural(entityName) {
  return `${toKebabCase(entityName)}s`;
}

export function parseMasterJdl(jdlContent) {
  const clean = jdlContent.replace(/\/\*[\s\S]*?\*\//g, '');
  const enums = new Map();
  const entities = new Map();
  const relationships = [];
  const diagnostics = [];

  if (/^\s*pagination\s+\S+\s+with\s+/m.test(clean)) {
    diagnostics.push({
      target: 'nhipster',
      severity: 'error',
      message: 'Unsupported directive "pagination ... with ...": pinned NHipster 4.2.0 parser requires "paginate ... with ...".',
    });
  }

  for (const match of clean.matchAll(/enum\s+(\w+)\s*\{([^}]+)\}/g)) {
    enums.set(match[1], match[0].trim());
  }

  for (const match of clean.matchAll(/entity\s+(\w+)(?:\s*\((\w+)\))?\s*\{([^}]+)\}/g)) {
    const [, name, tableName, body] = match;
    const fields = body
      .split('\n')
      .map(l => l.trim())
      .filter(l => l && !l.startsWith('//'));
    const referencedEnums = new Set();
    for (const line of fields) {
      const m = line.match(/^(\w+)\s+(\w+)/);
      if (m && enums.has(m[2])) {
        referencedEnums.add(m[2]);
      }
    }
    entities.set(name, { name, tableName: tableName || null, fields, referencedEnums: [...referencedEnums] });
  }

  for (const relBlock of clean.matchAll(/relationship\s+(OneToOne|ManyToOne|OneToMany|ManyToMany)\s*\{([\s\S]*?)\n\}/g)) {
    const [, type, body] = relBlock;
    const items = body
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    for (const item of items) {
      const m = item.match(/^(\w+)\{(\w+)(?:\((\w+)\))?(\s+required)?\}\s+to\s+(\w+)(\s+with\s+builtInEntity)?$/);
      if (m) {
        relationships.push({
          type,
          from: m[1],
          fieldName: m[2],
          displayField: m[3] || null,
          required: Boolean(m[4]),
          to: m[5],
          builtIn: Boolean(m[6]),
          raw: item,
        });
      }
    }
  }

  return { enums, entities, relationships, diagnostics };
}

export function extractEntitySlice(jdlContent, requestedEntities, target = 'nhipster') {
  const parsed = parseMasterJdl(jdlContent);
  const selected = new Set();
  const queue = [...requestedEntities];

  while (queue.length > 0) {
    const name = queue.shift();
    if (selected.has(name)) continue;
    if (!parsed.entities.has(name)) {
      throw new Error(`Entity "${name}" not found in master JDL`);
    }
    selected.add(name);

    // Pull transitive required domain relationships (excluding builtIn User)
    for (const rel of parsed.relationships) {
      if (rel.from === name && rel.required && !rel.builtIn && !selected.has(rel.to)) {
        queue.push(rel.to);
      }
    }
  }

  const orderedEntities = [...selected].sort();
  const enumNames = new Set();
  const warnings = [...parsed.diagnostics];

  for (const name of orderedEntities) {
    const entity = parsed.entities.get(name);
    for (const e of entity.referencedEnums) enumNames.add(e);
    if (target === 'crudforge' && entity.tableName) {
      warnings.push({
        target: 'crudforge',
        severity: 'info',
        message: `Stripped unsupported "(${entity.tableName})" table syntax for CRUDForge 1.0.3 on entity ${name}.`,
      });
    }
    if (target === 'crudforge' && pluralizeKebab(name) !== crudforgeNaivePlural(name)) {
      warnings.push({
        target: 'crudforge',
        severity: 'warning',
        message: `CRUDForge 1.0.3 naive plural "/api/${crudforgeNaivePlural(name)}" differs from Bloom standard "/api/${pluralizeKebab(name)}". Override resourceUrl in merge zone.`,
      });
    }
  }

  const lines = [];
  for (const enumName of [...enumNames].sort()) {
    lines.push(parsed.enums.get(enumName));
  }
  if (enumNames.size > 0) lines.push('');

  for (const name of orderedEntities) {
    const entity = parsed.entities.get(name);
    if (target === 'crudforge') {
      lines.push('@EnableAudit');
      lines.push(`entity ${entity.name} {`);
    } else {
      const tablePart = entity.tableName ? ` (${entity.tableName})` : '';
      lines.push(`entity ${entity.name}${tablePart} {`);
    }
    for (const f of entity.fields) {
      lines.push(`  ${f}`);
    }
    lines.push('}');
  }

  const relevantRels = parsed.relationships.filter(rel => {
    if (!selected.has(rel.from)) return false;
    if (target === 'crudforge') {
      if (rel.builtIn) {
        warnings.push({
          target: 'crudforge',
          severity: 'info',
          message: `Omitted server-managed builtIn relationship "${rel.raw}" for CRUDForge 1.0.3.`,
        });
        return false;
      }
      return selected.has(rel.to);
    }
    return rel.builtIn || selected.has(rel.to);
  });

  if (relevantRels.length > 0) {
    lines.push('');
    const grouped = new Map();
    for (const rel of relevantRels) {
      if (!grouped.has(rel.type)) grouped.set(rel.type, []);
      const line =
        target === 'crudforge'
          ? `${rel.from}{${rel.fieldName}${rel.displayField ? `(${rel.displayField})` : ''}} to ${rel.to}`
          : rel.raw;
      grouped.get(rel.type).push(line);
    }
    for (const [type, relLines] of grouped.entries()) {
      lines.push(`relationship ${type} {`);
      lines.push(relLines.map(r => `  ${r}`).join(',\n'));
      lines.push('}');
    }
  }

  if (target === 'nhipster') {
    const list = orderedEntities.join(', ');
    lines.push('');
    lines.push(`dto ${list} with mapstruct`);
    lines.push(`service ${list} with serviceClass`);
    lines.push(`paginate ${list} with pagination`);
  }

  return {
    output: `${lines.join('\n')}\n`,
    entities: orderedEntities,
    enums: [...enumNames].sort(),
    warnings,
  };
}

export function writeWithOverwriteProtection(filePath, content, force = false) {
  if (fs.existsSync(filePath) && !force) {
    throw new Error(`Refusing to overwrite existing file without --force: ${filePath}`);
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}
