-- 20261035_tourism_refresh.sql
-- Sección de Turismo: reemplaza los 18 lugares de ejemplo por 16 lugares reales de Marinilla y el Oriente Antioqueño
-- (fuente: los dos Excel entregados por el equipo, diciembre 2026). Sin cambios de esquema.
--
-- QUÉ HACE
--   1. Respaldo de la tabla actual en tourism_spots_backup_20261216 (con RLS activado y sin políticas: no se expone por la API).
--   2. Borra SOLO los 18 lugares de ejemplo por su id (duplicados y con fotos genéricas que no eran del lugar).
--   3. Inserta los 16 lugares reales (si el nombre ya existe no lo duplica), cada uno con su categoría existente
--      (Sitios de Interés / Naturaleza), la categoría original del Excel al inicio de la descripción y el enlace de su foto.
--      latitude/longitude quedan NULL a propósito: el Excel no trae coordenadas y no se inventan.
--      La app muestra «Ver ubicación en Google Maps» (búsqueda por nombre y dirección) y no dibuja el mapa sin coordenadas.
--   Las categorías Hoteles y Restaurantes quedan sin lugares: la página solo muestra categorías que tienen lugares.
--
-- ANTES DE EJECUTAR: copia de seguridad del proyecto (el plan gratuito no tiene copias automáticas).
-- REVERSIÓN (ver bloque comentado al final): restaura las filas desde tourism_spots_backup_20261216.

BEGIN;

CREATE TABLE IF NOT EXISTS public.tourism_spots_backup_20261216 AS TABLE public.tourism_spots;
ALTER TABLE public.tourism_spots_backup_20261216 ENABLE ROW LEVEL SECURITY; -- sin políticas: solo el rol de servicio

DELETE FROM public.tourism_spots
WHERE id IN (
  'd1b90232-8bd1-5c2b-9f3b-444444444444', 'f764bda6-475f-420d-a3bf-2940072108c8', 'd1b90232-8bd1-5c2b-9f3b-555555555555',
  'e899e226-2099-491e-a6cf-90981c6e8616', '82574eee-d815-4de8-bb1d-9133d0aab82d', '929fc85d-586a-44a5-97c3-5526ea47fd20',
  'd1b90232-8bd1-5c2b-9f3b-333333333333', 'd1b90232-8bd1-5c2b-9f3b-777777777777', 'd305b197-cdea-4054-a6b7-150694d2d227',
  'b4c7e547-5da8-46be-8b02-a2fe593adc6a', 'd1b90232-8bd1-5c2b-9f3b-888888888888', 'ff6a885c-0436-4588-a547-c5d728f7ab22',
  '7bfbc6bb-0c6f-47fd-9ae3-b89f4000b333', 'd1b90232-8bd1-5c2b-9f3b-666666666666', 'd1b90232-8bd1-5c2b-9f3b-111111111111',
  '64147a9f-fe84-4068-9790-022450a5d116', 'a923f266-57fb-499b-b931-23a29862ab40', 'd1b90232-8bd1-5c2b-9f3b-222222222222'
);

INSERT INTO public.tourism_spots (name, description, address, category_id, image_urls)
SELECT v.nombre, v.descripcion, v.direccion, c.id, ARRAY[v.foto]
FROM (VALUES
  ('Templo Nuestra Señora de la Asunción y Parque Principal', 'Arquitectónico / Religioso · Iglesia principal de estilo romano rediseñada por Charles Émile Carré (mismo arquitecto de la Catedral Metropolitana de Medellín).', 'Parque Principal, Centro de Marinilla', 'Sitios de Interés', 'https://elmarinillo.co/wp-content/uploads/2025/04/WhatsApp-Image-2025-04-07-at-6.47.44-PM.jpeg'),
  ('Capilla de Jesús Nazareno', 'Patrimonio Nacional / Histórico · Construida entre 1752 y 1760; declarada Monumento Nacional. Alberga un valioso retablo colonial y arte sacro de los siglos XVII y XVIII.', 'Cra. 29 # 31-2, Marinilla', 'Sitios de Interés', 'https://fundacionferrocarrildeantioquia.com/wp-content/uploads/2026/04/capilla-de-jesus-nazareno-municipio-de-marinilla-1.jpg'),
  ('Casa de la Cultura José Duque Gómez', 'Cultural / Museos · Epicentro cultural de ''La Esparta Colombiana''; reúne la biblioteca municipal, el Museo Histórico y Arqueológico y exposiciones de arte.', 'Cra. 29 # 30-20, Marinilla', 'Sitios de Interés', 'https://www.antioquia.gov.co/images/img/2026/12/11-12-restauracion-casa-cultura-medelllin-2.jpeg'),
  ('Museo de los Cristos, Cruces y Crucifijos', 'Museo / Arte Religioso · Alberga una de las colecciones más variadas del mundo con más de 2.580 piezas provenientes de más de 50 países, donada por Roberto Hoyos Castaño.', 'Interior Casa de la Cultura, Marinilla', 'Sitios de Interés', 'https://turismo.marinilla.city/wp-content/uploads/2022/05/Coleccion-de-cruces-cristos-y-crucifijos-mas-variada-del-mundo.-1.jpg'),
  ('Santuario y Parroquia María Auxiliadora', 'Arquitectónico / Religioso · Templo emblemático con una singular arquitectura modernista en forma de corona en honor a la Virgen María Auxiliadora.', 'Cl. 30 # 7, Barrio María Auxiliadora, Marinilla', 'Sitios de Interés', 'https://www.diosonrio.org.co/wp-content/uploads/2024/07/Parroquia-Santuario-Maria-Auxiliadora-Marinilla-scaled.jpg'),
  ('Fábrica de Guitarras Ensueño', 'Artesanal / Tradición Musical · Taller tradicional con más de 160 años de historia dedicado a la lutería y fabricación artesanal de guitarras, tiples y bandolas.', 'Zona urbana de Marinilla', 'Sitios de Interés', 'https://estaticos.elcolombiano.com/binrepository/848x565/34c0/780d565/none/11101/JJOQ/fabrica-de-guitarras-que-funciona-de_46707198_20241207171649.jpg'),
  ('Plazoleta de los Mártires', 'Histórico / Monumento · Espacio conmemorativo dedicado a los próceres e hijos de Marinilla que lucharon por la Independencia de Colombia.', 'Frente a la Capilla de Jesús Nazareno, Marinilla', 'Sitios de Interés', 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiPvmllAlowIRQbVLkimwUsU9AyvoecNousA1GblFh2MdciOPQ5OoC3ywXo9T1OzOkknQbfTAdYysk-NSAi-Ssj0k2cpjrTi6XDJgCfXohYTW87uYHQrH5wDtuhIzM8gSZvzlBhYYmAZPU/s1600/FANPAGE+TURISMO+MARINILLA+ANTIOQUIA+14.jpg'),
  ('Parque Internacional del Arte (Ruta El Árbol de la Vida)', 'Ecoturismo / Arte · Reserva natural y cultural que integra senderismo ecológico con esculturas monumentales al aire libre como ''El Árbol de la Vida''.', 'Vereda Salto Arriba, Marinilla', 'Naturaleza', 'https://elmarinillo.co/wp-content/uploads/2025/08/ruta-el-arbol-de-la-vida.jpg'),
  ('Piedra del Peñol', 'Naturaleza / Mirador · Principal ícono natural del Oriente Antioqueño a pocos minutos de Marinilla por la troncal hacia el embalse.', 'Vía Marinilla - El Peñol - Guatapé', 'Naturaleza', 'https://www.guatapecolombia.net/wp-content/uploads/2025/07/la-piedra-guatape-1.jpg'),
  ('Pueblo de Guatapé y sus Zócalos', 'Cultural / Arquitectónico · Destino turístico insignia del Oriente Antioqueño conectado directamente desde Marinilla.', 'Corredor turístico Marinilla - Guatapé', 'Sitios de Interés', 'https://www.vernicirioverde.it/wp-content/uploads/2024/08/gli_zocalos_di_guatape_1.jpeg'),
  ('Salto del Buey', 'Ecoturismo / Aventura · Cascada de 80 metros en bosque de niebla con senderos ecológicos, vía ferrata y canopy.', 'La Ceja / Abejorral, Antioquia', 'Naturaleza', 'https://ecoglobalexpeditions.com/wp-content/uploads/2023/04/Portada-Salto-Buey.jpg'),
  ('Parque Principal de El Retiro', 'Patrimonial / Gastronómico · Conocido como la ''Cuna de la Libertad'', destaca por su arquitectura colonial, cafés y ebanistería.', 'El Retiro, Antioquia', 'Sitios de Interés', 'https://www.celsa.com.co/wp-content/uploads/2023/08/PARQUE-EL-RETIRO-ANTIOQUIA-Celsa-2-scaled.jpg'),
  ('El Carmen de Viboral (Cuna de la Cerámica)', 'Artesanal / Cultural · Epicentro de la cerámica artesanal pintada a mano, Patrimonio Cultural Inmaterial de la Nación.', 'El Carmen de Viboral, Antioquia', 'Sitios de Interés', 'https://turismoantioquia.travel/wp-content/uploads/2021/12/EL-CARMEN-DE-VIBORAL-2.jpg'),
  ('Concepción (Pueblo Patrimonio)', 'Histórico / Colonial · Bien de Interés Cultural de la Nación, tierra natal de José María Córdova con calles empedradas.', 'Concepción, Antioquia', 'Sitios de Interés', 'https://viajala.com.co/news/wp-content/uploads/2025/10/Concepcion-Antioquia.jpg'),
  ('Río Melcocho', 'Naturaleza / Ríos · Uno de los ríos más cristalinos de Colombia, con pozos verde esmeralda y selva tropical.', 'Cocorná / El Carmen de Viboral, Antioquia', 'Naturaleza', 'https://posadasrurales.co/5914-large_default/eco-cabana-pocahontas-en-el-rio-santo-domingomelcochococorna-antioquia.jpg'),
  ('Museo Histórico Casa de la Convención', 'Histórico / Museo · Monumento histórico donde se firmó la Constitución Política de los Estados Unidos de Colombia en 1863.', 'Rionegro, Antioquia', 'Sitios de Interés', 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/36/Vista_frontal_de_la_Casa_de_la_Convenci%C3%B3n._Rionegro_%28Antioquia%29._Colombia.jpg/640px-Vista_frontal_de_la_Casa_de_la_Convenci%C3%B3n._Rionegro_%28Antioquia%29._Colombia.jpg')
) AS v(nombre, descripcion, direccion, categoria, foto)
JOIN public.tourism_categories c ON c.name = v.categoria
WHERE NOT EXISTS (SELECT 1 FROM public.tourism_spots s WHERE s.name = v.nombre);

COMMIT;

-- ===================== REVERSIÓN (no ejecutar salvo que haga falta) =====================
-- BEGIN;
-- DELETE FROM public.tourism_spots;
-- INSERT INTO public.tourism_spots SELECT * FROM public.tourism_spots_backup_20261216;
-- COMMIT;
-- (y, cuando ya no se necesite: DROP TABLE public.tourism_spots_backup_20261216;)
