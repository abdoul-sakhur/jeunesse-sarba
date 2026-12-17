-- =============================================================================
--  Association jeune-sarba — Jeu de données de démonstration
--  Quartiers d'Abidjan / Bingerville, 4 postes du bureau pourvus,
--  1 doublon intentionnel (KOUASSI Aya Marie / KOUASI Aya-Marie : même téléphone)
--  1 doublon orthographique (DIABATÉ Ibrahim / DIABATE Ibrahima)
--  À exécuter APRÈS schema.sql, dans le SQL Editor (rôle postgres).
-- =============================================================================

insert into public.members
  (nom, prenoms, telephone, quartier, profession, role_association,
   date_adhesion, created_at, enrollment_source, artci_consent, artci_consent_date)
select
  v.nom, v.prenoms, v.tel, v.quartier, v.profession,
  v.role::public.role_association,
  (now() - make_interval(days => v.days))::date,
  now() - make_interval(days => v.days),
  v.src::public.enrollment_source,
  true,
  now() - make_interval(days => v.days)
from (values
  ('KONAN',     'Yao Emmanuel',          '0707451289',     'Bingerville - Santé', 'Enseignant',              'Président',    340, 'bureau'),
  ('TRAORÉ',    'Mariam',                '0505236741',     'Cocody',              'Juriste',                 'Secrétaire',   338, 'bureau'),
  ('KOUAMÉ',    'Adjoua Bernadette',     '0102334455',     'Riviéra',             'Comptable',               'Trésorier',    335, 'bureau'),
  ('BAMBA',     'Seydou',                '0758901234',     'Yopougon',            'Journaliste',             'Porte-parole', 330, 'bureau'),
  ('YAO',       'Kouadio Jean-Baptiste', '0748115522',     'Bingerville - Santé', 'Agriculteur',             'Membre',       300, 'bureau'),
  ('COULIBALY', 'Fatoumata',             '0566778899',     'Treichville',         'Commerçante',             'Membre',       280, 'bureau'),
  ('DIABATÉ',   'Ibrahim',               '0544210987',     'Abobo',               'Mécanicien',              'Membre',       260, 'bureau'),
  ('N''GUESSAN','Ange Désiré',           '0709876543',     'Yopougon',            'Électricien',             'Membre',       240, 'qr_link'),
  ('OUATTARA',  'Aminata',               '0153627180',     'Koumassi',            'Couturière',              'Membre',       220, 'bureau'),
  ('KONÉ',      'Moussa',                '0778563412',     'Abobo',               'Chauffeur VTC',           'Membre',       200, 'qr_link'),
  ('KOFFI',     'Amenan Rachelle',       '0587654321',     'Bingerville - Santé', 'Sage-femme',              'Membre',       185, 'bureau'),
  ('ADOU',      'Serge Patrick',         '0103040506',     'Plateau',             'Banquier',                'Membre',       170, 'qr_link'),
  ('AKA',       'Esther Grâce',          '0767452301',     'Cocody',              'Étudiante',               'Membre',       150, 'qr_link'),
  ('TOURÉ',     'Awa',                   '0546372819',     'Port-Bouët',          'Restauratrice',           'Membre',       135, 'bureau'),
  ('DJÉDJÉ',    'Hervé',                 '0712983465',     'Yopougon',            'Informaticien',           'Membre',       120, 'qr_link'),
  ('SANOGO',    'Abdoulaye',             '0174829301',     'Koumassi',            'Menuisier',               'Membre',       105, 'bureau'),
  ('BLÉ',       'Christelle',            '0598127634',     'Riviéra',             'Pharmacienne',            'Membre',        90, 'qr_link'),
  ('GNAHORÉ',   'Lucien',                '0723456781',     'Bingerville - Santé', 'Maçon',                   'Membre',        80, 'bureau'),
  ('ASSI',      'Jean-Marc',             '0145678923',     'Marcory',             'Plombier',                'Membre',        70, 'bureau'),
  ('KOUASSI',   'Aya Marie',             '0707123456',     'Marcory',             'Infirmière',              'Membre',        60, 'bureau'),
  ('DOSSO',     'Karidja',               '0563829174',     'Treichville',         'Coiffeuse',               'Membre',        52, 'qr_link'),
  ('AHOUA',     'Prisca',                '0789012345',     'Cocody',              'Développeuse web',        'Membre',        45, 'qr_link'),
  ('SORO',      'Daouda',                '0156473829',     'Abobo',               'Vendeur',                 'Membre',        38, 'bureau'),
  ('EHUI',      'Paul-Henri',            '0734561298',     'Port-Bouët',          'Douanier',                'Membre',        32, 'bureau'),
  ('KOUADIO',   'Affoué Sandrine',       '0578439201',     'Yopougon',            'Assistante de direction', 'Membre',        25, 'qr_link'),
  ('FOFANA',    'Lassina',               '0718293746',     'Bingerville - Santé', 'Électronicien',           'Membre',        18, 'bureau'),
  ('ZADI',      'Marc',                  '0509182736',     'Anyama',              'Tailleur',                'Membre',        12, 'qr_link'),
  ('DIABATE',   'Ibrahima',              '0102938475',     'Abobo',               'Mécanicien auto',         'Membre',        10, 'qr_link'),
  ('N''DRI',    'Akissi Pélagie',        '0790817263',     'Riviéra',             'Esthéticienne',           'Membre',         8, 'qr_link'),
  ('YAPI',      'Arnaud',                '0127364554',     'Plateau',             'Avocat',                  'Membre',         5, 'bureau'),
  -- >>> DOUBLON INTENTIONNEL : même numéro que KOUASSI Aya Marie, orthographe différente
  ('KOUASI',    'Aya-Marie',             '+2250707123456', 'Marcory',             'Infirmière',              'Membre',         3, 'qr_link'),
  ('BOGUI',     'Rodrigue',              '0745362718',     'Bingerville - Santé', 'Gendarme',                'Membre',         1, 'qr_link')
) as v(nom, prenoms, tel, quartier, profession, role, days, src)
order by v.days desc;
