// Áreas de trabajo de La Cabaña. Cada área tiene sus propias tareas, responsables y catálogos.
// Los textos de los campos se adaptan al vocabulario de cada área.

export const AREAS = {
  agricola: {
    id: 'agricola',
    nombre: 'Agrícola',
    titulo: 'Planner Agrícola',
    sub: 'Cerezos y maíz',
    color: '#75980B',
    catDoc: 'catalogos',
    etSector: 'Sector / cultivo',
    etSectorPl: 'Sectores / cultivos',
    etCorto: 'sector',
    etUbic: 'Cuartel / ubicación',
    phUbic: 'Ej: Cuarteles 1 al 4',
    phTitulo: 'Ej: Poda de formación cuartel 3',
    sectores: ['Cerezos 2018', 'Cerezos 2024', 'Maíz'],
    labores: ['Poda', 'Riego', 'Fertilización', 'Aplicación fitosanitaria', 'Control de malezas', 'Raleo', 'Cosecha',
      'Siembra', 'Preparación de suelo', 'Monitoreo de plagas', 'Mantención de riego', 'Mantención de maquinaria', 'Otro']
  },
  forestal: {
    id: 'forestal',
    nombre: 'Forestal',
    titulo: 'Planner Forestal',
    sub: 'Plantaciones y cosecha',
    color: '#049F9A',
    catDoc: 'catalogos-forestal',
    etSector: 'Predio',
    etSectorPl: 'Predios',
    etCorto: 'predio',
    etUbic: 'Rodal / ubicación',
    phUbic: 'Ej: Rodal 12',
    phTitulo: 'Ej: Control de malezas rodal 12',
    sectores: ['Predio principal'],
    labores: ['Preparación de suelo', 'Plantación', 'Replante', 'Control de malezas', 'Fertilización', 'Poda', 'Raleo',
      'Cosecha', 'Despacho de madera', 'Construcción y mantención de caminos', 'Cortafuegos y prevención de incendios',
      'Inventario forestal', 'Control de plagas', 'Otro']
  },
  transportes: {
    id: 'transportes',
    nombre: 'Transportes',
    titulo: 'Planner Transportes',
    sub: 'Camiones y maquinaria',
    color: '#168EFF',
    catDoc: 'catalogos-transportes',
    etSector: 'Tipo de equipo',
    etSectorPl: 'Tipos de equipo',
    etCorto: 'tipo de equipo',
    etUbic: 'Patente / equipo',
    phUbic: 'Ej: Camión AB-CD-12',
    phTitulo: 'Ej: Mantención 10.000 km camión 3',
    sectores: ['Camiones', 'Maquinaria', 'Vehículos livianos'],
    labores: ['Mantención preventiva', 'Reparación', 'Revisión técnica', 'Permiso de circulación', 'Cambio de neumáticos',
      'Lubricación y engrase', 'Viaje / despacho', 'Carga de combustible', 'Documentación', 'Otro']
  }
};

export const AREA_IDS = Object.keys(AREAS);
export const areaDe = t => (t && AREAS[t.area]) ? t.area : 'agricola';
