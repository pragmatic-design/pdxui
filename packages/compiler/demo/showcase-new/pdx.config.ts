// The showcase's pdx config, for `pdx check` and the editor: the build reads vite.config.ts.
export default {
    // The blocks `pdx add` copies, a component folder besides pages/ (#1683): the blocks gallery
    // renders them. vite.config.ts gives pdx() the same folder.
    components: '../../../blocks',
};
