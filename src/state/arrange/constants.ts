import type { ItemSort, ListSort } from './types';

/** Oldest first and nothing else: the order both screens showed before there was a sort. */
export const DEFAULT_LIST_SORT: ListSort = { az: null, date: 'asc' };
export const DEFAULT_ITEM_SORT: ItemSort = { todo: null, az: null, date: 'asc' };

/** The combining diacritical marks, U+0300–U+036F: what `NFD` splits an accent into. */
export const MARKS = /[̀-ͯ]/g;

const ACCENTED =
  'ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝàáâãäåçèéêëìíîïñòóôõöùúûüýÿĀāĂăĄąĆćĈĉĊċČčĎďĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĨĩĪīĬĭĮįİĴĵĶķĹĺĻļĽľŃńŅņŇňŌōŎŏŐőŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŨũŪūŬŭŮůŰűŲųŴŵŶŷŸŹźŻżŽž';
const BASE =
  'AAAAAACEEEEIIIINOOOOOUUUUYaaaaaaceeeeiiiinooooouuuuyyAaAaAaCcCcCcCcDdEeEeEeEeEeGgGgGgGgHhIiIiIiIiIJjKkLlLlLlNnNnNnOoOoOoRrRrRrSsSsSsSsTtTtUuUuUuUuUuUuWwYyYZzZzZz';
export const TABLE = new Map([...ACCENTED].map((letter, i) => [letter, BASE[i]]));

export const RUNS = /\d+|\D+/g;
