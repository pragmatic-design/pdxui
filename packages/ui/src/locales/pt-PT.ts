// European Portuguese (#1685): Brazilian Portuguese (`pt`) with the strings European Portuguese words
// differently, so a fix to a string both share is made once. Machine-drafted and not yet reviewed by a native
// speaker (`draft: true`). `tests/unit/locales.test.ts` holds the merged result to the English like every
// language, so a key named here that `pt` does not have fails by name.
//
// What changes: the progressive is «a» + infinitive (A carregar, not Carregando); Guardar and Eliminar, not
// Salvar and Excluir; ficheiro, ecrã, palavra-passe, separador, registo, secção; Prima and Escreva, not
// Pressione and Digite; «Tem a certeza?».

import type { UiLocale } from './index';
import type { ComponentStrings } from '@pdxui/core';
import pt from './pt';

/** component → key → the European Portuguese, where it is not the Brazilian. */
const differences: Record<string, ComponentStrings> = {
    diagram: { undo: 'Anular', next: 'Secção seguinte' },
    'video-editor': {
            select: 'Selecionar intervalo',
        move: 'Mova a seleção com as setas. Mantenha Shift premido para mover por segundos inteiros.',
        samples: 'Pré-visualização de fotogramas indisponível. Ainda é possível cortar o vídeo indicando os tempos.',
        undo: 'Anular', reset: 'Repor', load: 'Carregar linha temporal',
        working: 'A preparar ficheiro…', ready: 'Ficheiro pronto.',
        failed: 'Falha ao exportar. Tente novamente.',
    },
    'video-player': {
            timeline: 'A linha cronológica não está disponível. Utilize a barra de progresso para continuar.',
            embedded: 'A reprodução foi bloqueada. Prima Reproduzir no leitor incorporado.',
        expand: 'Ecrã inteiro', loading: 'A carregar vídeo…',
        decode: 'Não foi possível abrir o vídeo. Verifique o ficheiro ou tente novamente.',
        blocked: 'Reprodução interrompida. Prima Reproduzir para tentar novamente.',
        fullscreen: 'Ecrã inteiro indisponível.',
    },
    'captcha': { pending: 'Verificação em curso…', reset: 'Repor' },
    'code-scanner': {
        start: 'Iniciar câmara', reading: 'A ler…',
        denied: 'Acesso à câmara recusado.', camera: 'Câmara indisponível.',
    },
    share: {
        label: 'Partilhar esta página', native: 'Partilhar', copy: 'Copiar ligação', email: 'E-mail',
        copied: 'Copiado', shared: 'Enviado para o menu de partilha', cancelled: 'Partilha cancelada',
        unavailable: 'Não é possível partilhar. Copie a ligação abaixo.',
        failed: 'Copie a ligação manualmente.', invalid: 'Ligação inválida',
    },
    'block-editor': {
        undo: 'Anular',
        preview: 'Pré-visualização',
        missing: 'Conteúdo multimédia indisponível · {ref}',
        remove: 'Eliminar',
        search: 'Procurar comando',
        hint: 'Escreva ou introduza / para ver os comandos',
        shortcut: 'Introduza / numa linha vazia para escolher um tipo de bloco.',
    },
    chat: {
        user: 'Eu',
        pending: 'A responder…',
        retry: 'Tentar de novo',
        loading: 'A carregar mensagens…',
    },
    'code-viewer': {
        files: 'Ficheiros de origem', expand: 'Ecrã inteiro', collapse: 'Sair do ecrã inteiro',
        find: 'Procurar no ficheiro', next: 'Resultado seguinte', close: 'Fechar pesquisa',
        missing: 'Sem resultados', plain: 'A mostrar texto sem formatação',
    },
    'code-editor': {
        undo: 'Anular',
        readonly: 'Só de leitura',
        retry: 'Tentar de novo',
        analysis: 'Não foi possível verificar esta versão do ficheiro.',
    },
    'diff-viewer': {
        file: 'Rever ficheiro',
        layout: 'Disposição',
        all: 'Mostrar ficheiro completo',
        find: 'Procurar nas duas versões',
    },
    gantt: {
        finish: 'Fim',
        undo: 'Anular',
        search: 'Procurar predecessora',
        loading: 'A carregar',
        chooseEnd: 'Escolha um ponto noutra tarefa. Prima Esc para cancelar.',
        retry: 'Tentar de novo',
        failure: 'Não foi possível carregar ou guardar as alterações.',
        save: 'Guardar alterações',
        FS: 'Fim para início',
        FF: 'Fim para fim',
        SF: 'Início para fim',
        rename: 'Mudar o nome da tarefa',
        findParent: 'Procurar tarefa superior',
    },
    'kanban-tools': {
        rename: 'Mudar o nome',
    },
    'knowledge-graph-3d': {
        hint: 'Arraste para rodar · Shift para deslocar · Ctrl/⌘ + roda do rato ou gesto de pinça para ajustar o zoom',
        keys: 'As setas rodam a vista. Use Alt e arraste para rodar mesmo no modo de deslocamento. Shift e setas deslocam a vista. Use mais e menos para ajustar o zoom e Home para restaurar a vista. Escolha Lista para explorar as notas.',
    },
    'knowledge-graph': {
        search: 'Procurar nota ou fonte',
        loading: 'A carregar notas…',
        retry: 'Tentar de novo',
        hint: 'Selecione uma nota para ver as ligações e fontes.',
        related: 'Ligações',
        none: 'Sem ligações',
        edges: 'Ligações',
    },
    'org-chart': {
        search: 'Procurar colega',
        panHint: 'Deslocar (mantenha premida a barra de espaço e arraste)',
        moveHere: 'Mover para aqui',
        undo: 'Anular',
        save: 'Guardar alterações',
        retry: 'Tentar de novo',
        loading: 'A carregar',
        failed: 'Não foi possível carregar ou guardar o diretório.',
    },
    'pivot-grid': {
        view: 'Ver registos',
        detail: 'Registos de origem',
        retry: 'Tentar de novo',
        loading: 'A carregar',
        empty: 'Sem registos',
    },
    'speech-button': {
        listening: 'A ouvir…',
        stopping: 'A concluir…',
        denied: 'Acesso ao microfone negado. Pode continuar a escrever.',
        silent: 'Não foi detetada qualquer voz. Tente novamente.',
    },
    'workflow-editor': {
        save: 'Guardar rascunho',
        retry: 'Tentar de novo',
        unlink: 'Remover ligação',
        connect: 'Arraste entre as portas ou ative duas em sequência para ligá-las.',
        entry: 'Ligue as demais etapas para definir uma única etapa inicial.',
        unreachable: 'Ligue esta etapa ao caminho principal.',
        direction: 'Substitua a ligação por uma seta unidirecional.',
        'frame-transition': 'Ligue as etapas em vez das molduras.',
        'hidden-transition': 'Torne a ligação visível.',
    },
    workflow: {
        loading: 'A carregar histórico…',
        retryLoad: 'Tentar de novo',
        running: 'Em curso',
        retry: 'Tentar de novo',
        latest: 'Em direto',
    },
    'alert-dialog': { title: 'Tem a certeza?', typeToConfirm: 'Escreva {text} para confirmar:' },
    'auto-form': { submit: 'Guardar' },
    'edit-drawer': { save: 'Guardar' },
    'error-boundary': { message: 'Ocorreu um erro.' },
    'infinite-scroll': { loading: 'A carregar...' },
    'field-group': { toggle: 'Mostrar ou ocultar a secção' },
    kanban: {
        instructions: 'Prima Espaço ou Enter para agarrar o cartão, as setas para o mover, Espaço ou Enter para o largar e Esc para cancelar. O menu Mover faz o mesmo.',
        lifted: '{title} agarrado. {column}, posição {position} de {total}.',
        dropped: '{title} largado. {column}, posição {position} de {total}.',
    },
    scheduler: {
        instructions: 'Prima Espaço para agarrar o evento, as setas para o mover, Shift e as setas para mover o fim, Alt, Shift e as setas para mover o início, Espaço ou Enter para o largar e Esc para cancelar.',
        lifted: '{title} agarrado. {when}.',
        picked: '{title} agarrado. Escolha o horário para onde o mover ou prima Esc.',
        pickedResize: '{title} agarrado. Escolha o horário em que deve terminar ou prima Esc.',
        save: 'Guardar', delete: 'Eliminar', saved: '{title} guardado', deleted: '{title} eliminado',
    },
    'signature-pad': { type: 'Escrever', typeLabel: 'Escreva o seu nome' },
    'sortable-list': {
        instructions: 'Prima Espaço ou Enter para agarrar o item, as setas para o mover, Espaço ou Enter para o largar e Esc para cancelar.',
        lifted: '{label} agarrado.', dropped: '{label} largado.',
    },
    'password-input': { show: 'Mostrar a palavra-passe', hide: 'Ocultar a palavra-passe' },
    'entity-grid': {
        delete: 'Eliminar {label}', bulkDelete: 'Eliminar', confirm: 'Eliminar', confirmOne: 'Eliminar {label}?',
        confirmMany: '{count, plural, one {Eliminar # registo?} other {Eliminar # registos?}}',
    },
    image: { download: 'Transferir', newTab: 'Abrir num novo separador' },
    timeline: { pending: 'Em curso...' },
    'bottom-sheet': { height: '{percent}% do ecrã' },
    cascader: { loading: 'A carregar...' },
    fieldset: { toggle: 'Mostrar ou ocultar a secção' },
    command: { placeholder: 'Escreva um comando...' },
    'file-upload': {
        preview: 'Pré-visualização',
        previewName: 'Pré-visualização de {name}',
        drop: 'Largue os ficheiros aqui ou clique para procurar', tooLarge: 'Ficheiro demasiado grande (máx. {size})',
        notAccepted: 'Tipo de ficheiro não aceite', tooMany: 'Ficheiros a mais (máx. {n})',
        dropFolder: 'Largue uma pasta aqui ou clique para procurar',
    },
    'filter-builder': {
        saved: 'Filtros guardados', savedReload: 'Recarregue a página para usar os filtros guardados', savedEmpty: 'Nenhum filtro guardado', saveAs: 'Guardar como…', save: 'Guardar',
        deleteShort: 'Eliminar', delete: 'Eliminar {name}',
    },
    input: { loading: 'A carregar' },
    'pdf-viewer': { next: 'Página seguinte', rotate: 'Rodar no sentido dos ponteiros do relógio', panel: 'Painel lateral', thumbnails: 'Miniaturas', outline: 'Estrutura', find: 'Procurar no documento', findPrevious: 'Ocorrência anterior', findNext: 'Ocorrência seguinte', closeFind: 'Fechar a pesquisa', match: '{n} de {count}', noMatches: 'Sem resultados', print: 'Imprimir', preparingPrint: 'A preparar a impressão…', printError: 'Não foi possível imprimir o documento.', download: 'Transferir', fields: 'Campos de assinatura', signature: 'Assinatura', initials: 'Rubrica', date: 'Data', text: 'Texto', required: 'Obrigatório', removeField: 'Remover campo', movableField: 'campo deslocável', fieldInstructions: 'As setas movem o campo; com Shift, mais longe. Alt com as setas redimensiona-o. Delete remove-o.', fieldName: '{kind}, página {page}', isRequired: 'obrigatório', filled: 'preenchido', signing: 'Assinatura', fieldsCount: 'Campos: {count}', fieldOf: 'Campo {n} de {count}', previousField: 'Campo anterior', nextField: 'Campo seguinte', requiredLeft: 'Campos obrigatórios em falta: {n}', readyToFinish: 'Todos os campos obrigatórios estão preenchidos', finish: 'Concluir', signatureTitle: 'A sua assinatura', initialsTitle: 'A sua rubrica', apply: 'Aplicar', cancel: 'Cancelar' },
    'image-editor': { rotate: 'Rodar', undo: 'Anular', reset: 'Repor', fit: 'Ajustar à vista', undone: 'Anulado: {step}', cropSize: '{width} por {height} píxeis, a partir de {x}, {y}', cropInstructions: 'As setas movem a área de recorte; com Shift, mais longe. Alt com as setas redimensiona-a. Enter aplica o recorte, Esc anula-o.', rotateLeft: 'Rodar para a esquerda', rotateRight: 'Rodar para a direita', adjust: 'Ajustar', filter: 'Filtro', filters: 'Filtros', none: 'Nenhum', brightness: 'Brilho', contrast: 'Contraste', saturation: 'Saturação', exposure: 'Exposição', temperature: 'Temperatura', hue: 'Matiz', gamma: 'Gama', sharpen: 'Nitidez', blur: 'Desfocagem', vignette: 'Vinheta', resetAdjustment: 'Repor {name}', resetAdjustments: 'Repor ajustes', filterMono: 'Monocromático', filterNoir: 'Noir', filterSepia: 'Sépia', filterWarm: 'Quente', filterCool: 'Frio', filterFaded: 'Desbotado', filterVivid: 'Vívido', filterPastel: 'Pastel', filterMatte: 'Mate', filterVintage: 'Vintage', filterBright: 'Luminoso', filterInvert: 'Inverter', annotate: 'Anotar', annotation: 'anotação', annotationInstructions: 'As setas movem a anotação; com Shift, mais longe. Alt com as setas redimensiona-a. Os parênteses retos rodam-na; com Shift, 15 graus. Enter edita um texto, Delete remove a anotação, Escape limpa a seleção.', select: 'Selecionar', rect: 'Retângulo', ellipse: 'Elipse', line: 'Linha', arrow: 'Seta', pen: 'Caneta', text: 'Texto', picture: 'Imagem', add: 'Adicionar: {kind}', addImage: 'Adicionar imagem', addSticker: 'Adicionar: {name}', annotationText: 'Texto da anotação', stroke: 'Cor', strokeWidth: 'Espessura do traço', fill: 'Preenchimento', fontSize: 'Tamanho do tipo de letra', bold: 'Negrito', opacity: 'Opacidade', angle: 'Ângulo', duplicate: 'Duplicar', bringForward: 'Trazer para a frente', sendBackward: 'Enviar para trás', deleteAnnotation: 'Eliminar anotação', addAnnotation: 'Adicionar anotação', moveAnnotation: 'Mover anotação', resizeAnnotation: 'Redimensionar anotação', turnAnnotation: 'Rodar anotação', editAnnotation: 'Editar anotação', redact: 'Ocultar', redaction: 'área ocultada', redactionInstructions: 'As setas movem a área; com Shift, mais longe. Alt com as setas redimensiona-a. Delete remove-a, Escape limpa a seleção.', pixelate: 'Pixelizar', filledRegion: 'Área preenchida', pixelatedRegion: 'Área pixelizada', addRedaction: 'Adicionar área ocultada', moveRedaction: 'Mover área ocultada', resizeRedaction: 'Redimensionar área ocultada', deleteRedaction: 'Eliminar área ocultada', redactMode: 'Alterar área ocultada', saved: 'Guardado', savedAs: 'Guardado como {name}', saveFailed: 'Não foi possível guardar a imagem.' },
    mention: { loading: 'A carregar...', placeholder: 'Escreva @ para mencionar alguém' },
    'file-manager': { label: 'Ficheiros', root: 'Ficheiros', toolbar: 'Ações de ficheiros', upload: 'Carregar', rename: 'Mudar o nome', delete: 'Eliminar', view: 'Vista', deleteTitle: '{n, plural, one {Eliminar # item?} other {Eliminar # itens?}}', deleteMessage: 'Esta ação não pode ser anulada.', deleted: '{n, plural, one {# item eliminado} other {# itens eliminados}}', folders: 'Pastas', moved: '{n, plural, one {# item movido} other {# itens movidos}}', open: 'Abrir', cut: 'Cortar', copy: 'Copiar', paste: 'Colar', copied: '{n, plural, one {# item copiado} other {# itens copiados}}', sortedAscending: '{column}, ordem crescente', sortedDescending: '{column}, ordem decrescente', preview: 'Pré-visualização', previewEmpty: 'Selecione um ficheiro para o pré-visualizar', previewNone: 'Pré-visualização indisponível', openNewTab: 'Abrir num novo separador', folder: 'Pasta', errorNotFound: 'Já não existe.', errorConflict: 'Esse nome já está a ser utilizado.', errorForbidden: 'Não tem permissão para fazer isso.', errorInvalid: 'Esse nome não pode ser utilizado.', errorFailed: 'Não resultou. Tente novamente.', dropHint: 'Largue aqui os ficheiros para os carregar', uploading: '{n, plural, one {A carregar # ficheiro…} other {A carregar # ficheiros…}}', uploaded: '{n, plural, one {# ficheiro carregado} other {# ficheiros carregados}}' },
    'notification-center': { loading: 'A carregar…' },
    tabs: { add: 'Adicionar separador', more: 'Mais separadores', closeOthers: 'Fechar os outros separadores', closeAfter: 'Fechar os separadores seguintes' },
    'rich-text': {
        alignCenter: 'Centrar', deleteRow: 'Eliminar linha', deleteColumn: 'Eliminar coluna', deleteTable: 'Eliminar tabela',
        subscript: 'Inferior à linha', superscript: 'Superior à linha', indent: 'Aumentar avanço', outdent: 'Diminuir avanço',
        linkNewTab: 'Abrir num novo separador', removeLink: 'Remover a ligação', imageFromUrl: 'A partir de URL', paragraph: 'Parágrafo', plainText: 'Texto simples', codeLanguage: 'Linguagem do código', listStyle: 'Estilo da lista', listDisc: 'Disco', listCircle: 'Círculo', listSquare: 'Quadrado', listStartAt: 'Começar em…', listStartNumber: 'Número inicial', listStartInvalid: 'Introduza um número inteiro a partir de 1.', mergeCells: 'Unir células', splitCell: 'Dividir célula', toggleHeaderColumn: 'Coluna de cabeçalho', cellBackground: 'Fundo da célula', nextCell: 'Célula seguinte', previousCell: 'Célula anterior', clearCells: 'Limpar as células selecionadas', cellAboveBelow: 'Célula acima ou abaixo', selectCells: 'Selecionar células', fontSize: 'Tamanho do tipo de letra', fontSizeSmall: 'Pequeno', fontSizeNormal: 'Normal', fontSizeLarge: 'Grande', fontFamily: 'Tipo de letra', fontFamilyDefault: 'Predefinido', fontFamilyHeading: 'Título', fontFamilyMono: 'Monoespaçado', lineHeight: 'Altura da linha', lineHeightDefault: 'Predefinida', lineHeightTight: 'Apertada', lineHeightNormal: 'Normal', lineHeightLoose: 'Larga', sourceEditor: 'Código-fonte HTML', imageUpload: 'Carregar', imageBrowse: 'Procurar', imageFile: 'Ficheiro de imagem', imageDrop: 'ou largue aqui uma imagem', imageFileRequired: 'Escolha um ficheiro de imagem', imageUploading: 'A carregar {name}', cancelUpload: 'Cancelar o carregamento', imageUploadFailed: 'Não foi possível carregar {name}: {reason}', imageTooLarge: '{name} excede {size} e não foi inserida',
        invalidUrl: 'Introduza um endereço válido', invalidWidth: 'Introduza uma largura em píxeis inteiros',
        videoUnsupported: 'Introduza uma ligação do YouTube ou Vimeo',
    },
    'search-input': { searching: 'A pesquisar' },
    select: { loading: 'A carregar' },
    shared: { loading: 'A carregar…' },
    spinner: { loading: 'A carregar' },
    'data-grid': {
        'groupBar.dropHere': 'Arraste colunas para aqui para agrupar',
        'edit.save': 'Guardar', 'edit.saveAll': 'Guardar tudo', 'edit.delete': 'Eliminar', 'edit.dialogTitle': 'Editar registo',
    },
    'inline-edit': { save: 'Guardar' },
    popconfirm: { title: 'Tem a certeza?' },
    router: { loading: 'A carregar...', loaderFailed: 'Esta página não conseguiu carregar os seus dados' },
    form: { unsavedTitle: 'Alterações não guardadas', unsavedMessage: 'Há alterações não guardadas. Sair mesmo assim?' },
};

const ptPT: UiLocale = {
    tag: 'pt-PT',
    draft: true,
    strings: Object.fromEntries(
        Object.entries(pt.strings).map(([component, keys]) => [component, { ...keys, ...differences[component] }]),
    ),
};

export default ptPT;
