select tc.table_name,
       tc.column_name
  from user_tab_columns tc
 where tc.column_name like '%\_ID' escape '\'
   and tc.column_name <> 'ID'
   and not exists (
   select 1
     from user_constraints c
     join user_cons_columns cc
   on cc.constraint_name = c.constraint_name
    where c.constraint_type = 'R'
      and cc.table_name = tc.table_name
      and cc.column_name = tc.column_name
)
 order by tc.table_name,
          tc.column_name;