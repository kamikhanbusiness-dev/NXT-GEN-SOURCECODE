// int8 columns (money in minor units, identity ids) are parsed to JS numbers at runtime
// (see infrastructure/database/database.module.ts), so make the generated types agree.
const fs = require('fs');
const file = require('path').join(__dirname, '../src/infrastructure/persistence/database/db.types.ts');
const src = fs
  .readFileSync(file, 'utf8')
  .replace(/export type Int8 = ColumnType<string,/, 'export type Int8 = ColumnType<number,');
fs.writeFileSync(file, src);
