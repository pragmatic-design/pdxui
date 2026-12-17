// pdx-cascader's strings and its form-control registration, once per page: beside the component,
// whose .pdx script runs at every mount. Declared under `sideEffects`, as the bundler must keep it.

import { registerComponentStrings, registerFormControl } from '@pdxui/core';

registerComponentStrings('cascader', {
    placeholder: 'Select...',
    search: 'Search...',
    noData: 'No data',
    noMatch: 'No match',
    loading: 'Loading...',
    // `searchLabel` names the search input, `results` its listbox, `clear` the clear button.
    level: 'Level {n}', searchLabel: 'Search options', results: 'Search results', clear: 'Clear',
});

registerFormControl('pdx-cascader', {
    valueEvent: 'value-change',
    valueProp: 'value',
    valueExpr: 'e.detail?.value',
});
